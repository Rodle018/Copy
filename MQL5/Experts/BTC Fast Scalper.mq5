//+------------------------------------------------------------------+
//|                                             BTC Fast Scalper.mq5 |
//|               Expert Advisor de scalping pour BTCUSD en M1       |
//+------------------------------------------------------------------+
//|                                                                  |
//| PRINCIPE                                                         |
//|  Tendance    : EMA rapide au-dessus (long) ou au-dessous (short) |
//|                de l'EMA lente, calculées sur la clôture M1.      |
//|  Déclencheur : la clôture de la dernière bougie terminée         |
//|                franchit l'EMA rapide dans le sens de la tendance.|
//|  Filtre      : RSI > 50 (long) / RSI < 50 (short), optionnel.    |
//|  Stop        : StopATRMult x ATR de Wilder, mesuré depuis        |
//|                close[1].                                         |
//|  Objectif    : distance du stop x RewardRisk, depuis close[1].   |
//|  Sortie temps: fermeture au marché quand la bougie d'ouverture   |
//|                de la position atteint l'indice MaxBarsInTrade+1. |
//|                                                                  |
//| RÈGLES D'EXÉCUTION                                               |
//|  - Travail uniquement au premier tick d'une nouvelle bougie M1.  |
//|  - Tous les calculs portent sur la bougie clôturée (indice 1).   |
//|  - Lot fixe (LotSize), jamais recalculé : aucun money            |
//|    management, aucune martingale.                                |
//|  - Une seule position à la fois pour ce symbole et ce magic.     |
//|  - Compatible comptes netting et hedging.                        |
//+------------------------------------------------------------------+
#property copyright   "BTC Fast Scalper"
#property version     "1.00"
#property description "Scalper BTCUSD M1 : tendance EMA 9/21, entrée quand la clôture franchit l'EMA rapide,"
#property description "filtre RSI optionnel, stop ATR (Wilder), objectif en multiple du risque, sortie temps."
#property description "Lot fixe, aucune gestion monétaire, aucune martingale, une seule position à la fois."

#include <Trade\Trade.mqh>

//+------------------------------------------------------------------+
//| Constantes internes                                              |
//+------------------------------------------------------------------+
#define RSI_MIDLINE        50.0   // niveau médian du RSI
#define ATR_WARMUP_FACTOR  20     // fenêtre de calcul de l'ATR = ATRPeriod x 20 True Range
#define SLIPPAGE_POINTS    1000   // écart de prix toléré, en points (utilisé seulement en exécution
                                  // Instant/Request ; 1000 pts = 10 USD sur un BTCUSD coté à 2 décimales)
#define EA_ORDER_COMMENT      "BTC Fast Scalper"

//+------------------------------------------------------------------+
//| Sens de trading autorisé                                         |
//+------------------------------------------------------------------+
enum ENUM_SCALPER_DIRECTION
  {
   SCALPER_DIR_BOTH  = 0,   // Both
   SCALPER_DIR_LONG  = 1,   // Long only
   SCALPER_DIR_SHORT = 2    // Short only
  };

//+------------------------------------------------------------------+
//| Paramètres d'entrée                                              |
//+------------------------------------------------------------------+
input group "Volume"
// Lot fixe envoyé tel quel à chaque ordre (jamais recalculé)
input double                 LotSize        = 0.05;

input group "Moyennes mobiles exponentielles (clôture M1)"
// Période de l'EMA rapide
input int                    FastEMA        = 9;
// Période de l'EMA lente
input int                    SlowEMA        = 21;

input group "Filtre RSI (clôture M1)"
// Période du RSI
input int                    RSIPeriod      = 7;
// true : long seulement si RSI[1] > 50, short seulement si RSI[1] < 50
input bool                   UseRSIFilter   = true;

input group "Stop et objectif (ATR de Wilder)"
// Période de l'ATR
input int                    ATRPeriod      = 14;
// Distance du stop = StopATRMult x ATR[1]
input double                 StopATRMult    = 1.5;
// Distance de l'objectif = distance du stop x RewardRisk
input double                 RewardRisk     = 1.5;

input group "Sortie temps"
// Fermeture au marché quand iBarShift(heure d'ouverture) >= MaxBarsInTrade + 1
input int                    MaxBarsInTrade = 20;

input group "Divers"
// Sens autorisé : Both / Long only / Short only
input ENUM_SCALPER_DIRECTION Direction      = SCALPER_DIR_BOTH;
// Identifiant des positions de cet EA
input ulong                  MagicNumber    = 20261209;

//+------------------------------------------------------------------+
//| Variables globales                                               |
//+------------------------------------------------------------------+
CTrade   g_trade;                          // objet d'envoi des ordres
int      g_hFastEMA    = INVALID_HANDLE;   // handle EMA rapide (M1, clôture)
int      g_hSlowEMA    = INVALID_HANDLE;   // handle EMA lente  (M1, clôture)
int      g_hRSI        = INVALID_HANDLE;   // handle RSI (M1, clôture), créé seulement si le filtre est actif
datetime g_lastBarTime = 0;                // heure d'ouverture de la dernière bougie M1 mémorisée
bool     g_isHedging   = false;            // true : compte hedging ; false : netting ou bourse

//+------------------------------------------------------------------+
//| Initialisation                                                   |
//+------------------------------------------------------------------+
int OnInit()
  {
//--- 1. Cohérence des paramètres numériques
   if(!CheckInputs())
      return(INIT_PARAMETERS_INCORRECT);

//--- 2. Le lot fixe doit respecter le minimum, le maximum et le pas du symbole
   if(!ValidateLotSize())
      return(INIT_FAILED);

//--- 3. Type de compte : seul le hedging autorise plusieurs positions sur un même symbole
   g_isHedging = ((ENUM_ACCOUNT_MARGIN_MODE)AccountInfoInteger(ACCOUNT_MARGIN_MODE) == ACCOUNT_MARGIN_MODE_RETAIL_HEDGING);

//--- 4. Paramétrage de l'objet de trading
   g_trade.SetExpertMagicNumber(MagicNumber);
   g_trade.SetDeviationInPoints(SLIPPAGE_POINTS);
   if(!g_trade.SetTypeFillingBySymbol(_Symbol))
      PrintFormat("Avertissement : ni FOK ni IOC autorisés sur %s ; le mode de remplissage sera ajusté par CTrade à l'envoi.",
                  _Symbol);

//--- 5. Indicateurs, toujours calculés sur les bougies M1, quelle que soit l'unité du graphique
   ResetLastError();
   g_hFastEMA = iMA(_Symbol, PERIOD_M1, FastEMA, 0, MODE_EMA, PRICE_CLOSE);
   g_hSlowEMA = iMA(_Symbol, PERIOD_M1, SlowEMA, 0, MODE_EMA, PRICE_CLOSE);
   if(UseRSIFilter)
      g_hRSI = iRSI(_Symbol, PERIOD_M1, RSIPeriod, PRICE_CLOSE);

   if(g_hFastEMA == INVALID_HANDLE || g_hSlowEMA == INVALID_HANDLE ||
      (UseRSIFilter && g_hRSI == INVALID_HANDLE))
     {
      PrintFormat("Erreur : impossible de créer les indicateurs (code %d).", GetLastError());
      ReleaseIndicators();
      return(INIT_FAILED);
     }

//--- 6. Avertissements non bloquants
   if(Period() != PERIOD_M1)
      PrintFormat("Avertissement : graphique en %s ; l'EA travaille malgré tout sur les bougies M1.",
                  EnumToString(Period()));
   if(StringFind(_Symbol, "BTC") < 0)
      PrintFormat("Avertissement : EA conçu pour BTCUSD, symbole actuel %s.", _Symbol);

//--- La bougie en cours au démarrage n'est pas traitée : on attend la prochaine ouverture
   g_lastBarTime = 0;

   PrintFormat("Initialisé sur %s | compte %s | lot %g | EMA %d/%d | RSI %d (%s) | ATR %d x %g | RR %g | MaxBarsInTrade %d | sens %s | magic %I64u",
               _Symbol, g_isHedging ? "hedging" : "netting", LotSize, FastEMA, SlowEMA,
               RSIPeriod, UseRSIFilter ? "filtre actif" : "filtre inactif",
               ATRPeriod, StopATRMult, RewardRisk, MaxBarsInTrade,
               EnumToString(Direction), MagicNumber);

   return(INIT_SUCCEEDED);
  }

//+------------------------------------------------------------------+
//| Désinitialisation : libération des handles d'indicateurs         |
//+------------------------------------------------------------------+
void OnDeinit(const int reason)
  {
   ReleaseIndicators();
   PrintFormat("Arrêt de l'EA (raison %d).", reason);
  }

//+------------------------------------------------------------------+
//| Tick : tout le travail se fait à l'ouverture d'une bougie M1     |
//+------------------------------------------------------------------+
void OnTick()
  {
   if(!IsNewBar())
      return;

//--- 1. Une position de l'EA est ouverte : contrôle de la sortie temps
   if(HasOwnPosition())
     {
      ApplyTimeExit();

      //--- Tant qu'une position reste ouverte, aucun signal n'est pris
      if(HasOwnPosition())
         return;
     }

//--- 2. Aucune position : recherche d'un signal sur la bougie clôturée
   CheckForEntry();
  }

//+------------------------------------------------------------------+
//| Détection d'une nouvelle bougie M1                               |
//| Compare iTime(_Symbol, PERIOD_M1, 0) à la dernière valeur        |
//| mémorisée. Au tout premier appel, la valeur est seulement        |
//| mémorisée : la bougie déjà entamée au démarrage est ignorée.     |
//+------------------------------------------------------------------+
bool IsNewBar()
  {
   datetime barTime = iTime(_Symbol, PERIOD_M1, 0);
   if(barTime == 0)
      return(false);                       // historique M1 pas encore disponible

   if(barTime == g_lastBarTime)
      return(false);                       // toujours la même bougie

   bool firstCall = (g_lastBarTime == 0);
   g_lastBarTime  = barTime;
   return(!firstCall);
  }

//+------------------------------------------------------------------+
//| Vérifie les paramètres numériques                                |
//+------------------------------------------------------------------+
bool CheckInputs()
  {
   bool ok = true;

   if(FastEMA < 1 || SlowEMA < 1)
     {
      Print("Paramètre invalide : FastEMA et SlowEMA doivent être >= 1.");
      ok = false;
     }
   else
      if(FastEMA >= SlowEMA)
        {
         PrintFormat("Paramètre invalide : FastEMA (%d) doit être strictement inférieur à SlowEMA (%d).",
                     FastEMA, SlowEMA);
         ok = false;
        }

   if(UseRSIFilter && RSIPeriod < 1)
     {
      Print("Paramètre invalide : RSIPeriod doit être >= 1.");
      ok = false;
     }

   if(ATRPeriod < 1)
     {
      Print("Paramètre invalide : ATRPeriod doit être >= 1.");
      ok = false;
     }

   if(StopATRMult <= 0.0)
     {
      Print("Paramètre invalide : StopATRMult doit être > 0.");
      ok = false;
     }

   if(RewardRisk <= 0.0)
     {
      Print("Paramètre invalide : RewardRisk doit être > 0.");
      ok = false;
     }

   if(MaxBarsInTrade < 1)
     {
      Print("Paramètre invalide : MaxBarsInTrade doit être >= 1.");
      ok = false;
     }

   if(MagicNumber == 0)
     {
      Print("Paramètre invalide : MagicNumber = 0 est réservé aux ordres manuels.");
      ok = false;
     }

   return(ok);
  }

//+------------------------------------------------------------------+
//| Contrôle de LotSize contre SYMBOL_VOLUME_MIN / MAX / STEP        |
//+------------------------------------------------------------------+
bool ValidateLotSize()
  {
   double volMin  = SymbolInfoDouble(_Symbol, SYMBOL_VOLUME_MIN);
   double volMax  = SymbolInfoDouble(_Symbol, SYMBOL_VOLUME_MAX);
   double volStep = SymbolInfoDouble(_Symbol, SYMBOL_VOLUME_STEP);

   if(volMin <= 0.0 || volMax <= 0.0 || volStep <= 0.0)
     {
      PrintFormat("Erreur LotSize : spécifications de volume indisponibles pour %s (min %g, max %g, pas %g).",
                  _Symbol, volMin, volMax, volStep);
      return(false);
     }

//--- Tolérance infime pour absorber les erreurs d'arrondi des nombres flottants
   double eps = volStep * 1e-6;

   if(LotSize < volMin - eps)
     {
      PrintFormat("Erreur LotSize : %g est inférieur au volume minimal %g de %s.", LotSize, volMin, _Symbol);
      return(false);
     }

   if(LotSize > volMax + eps)
     {
      PrintFormat("Erreur LotSize : %g est supérieur au volume maximal %g de %s.", LotSize, volMax, _Symbol);
      return(false);
     }

//--- LotSize doit être un multiple entier du pas de volume
   double steps = LotSize / volStep;
   if(MathAbs(steps - MathRound(steps)) > 1e-6)
     {
      PrintFormat("Erreur LotSize : %g n'est pas un multiple du pas de volume %g de %s.", LotSize, volStep, _Symbol);
      return(false);
     }

   PrintFormat("LotSize %g valide (min %g, max %g, pas %g).", LotSize, volMin, volMax, volStep);
   return(true);
  }

//+------------------------------------------------------------------+
//| Libère un handle d'indicateur et le remet à INVALID_HANDLE       |
//+------------------------------------------------------------------+
void ReleaseHandle(int &handle, const string name)
  {
   if(handle == INVALID_HANDLE)
      return;

   ResetLastError();
   if(!IndicatorRelease(handle))
      PrintFormat("Avertissement : IndicatorRelease(%s) a échoué (code %d).", name, GetLastError());

   handle = INVALID_HANDLE;
  }

//+------------------------------------------------------------------+
//| Libère tous les handles d'indicateurs                            |
//+------------------------------------------------------------------+
void ReleaseIndicators()
  {
   ReleaseHandle(g_hFastEMA, "EMA rapide");
   ReleaseHandle(g_hSlowEMA, "EMA lente");
   ReleaseHandle(g_hRSI,     "RSI");
  }

//+------------------------------------------------------------------+
//| La position actuellement sélectionnée appartient-elle à l'EA ?   |
//+------------------------------------------------------------------+
bool IsOwnSelectedPosition()
  {
   return(PositionGetString(POSITION_SYMBOL) == _Symbol &&
          (ulong)PositionGetInteger(POSITION_MAGIC) == MagicNumber);
  }

//+------------------------------------------------------------------+
//| Existe-t-il une position ouverte pour ce symbole et ce magic ?   |
//| Le parcours par index fonctionne en netting comme en hedging.    |
//+------------------------------------------------------------------+
bool HasOwnPosition()
  {
   for(int i = PositionsTotal() - 1; i >= 0; i--)
     {
      ulong ticket = PositionGetTicket(i);   // sélectionne la position
      if(ticket == 0)
         continue;
      if(IsOwnSelectedPosition())
         return(true);
     }
   return(false);
  }

//+------------------------------------------------------------------+
//| Compte netting : une position étrangère (manuelle ou autre EA)   |
//| existe-t-elle sur le symbole ? Un nouvel ordre la modifierait au |
//| lieu d'ouvrir une position distincte : l'entrée est donc bloquée.|
//+------------------------------------------------------------------+
bool ForeignNettingPositionExists()
  {
   if(g_isHedging)
      return(false);

   if(!PositionSelect(_Symbol))
      return(false);

   if((ulong)PositionGetInteger(POSITION_MAGIC) == MagicNumber)
      return(false);

   PrintFormat("Entrée bloquée : compte netting et position étrangère %s de %g lot(s) (magic %I64d) déjà ouverte sur %s.",
               EnumToString((ENUM_POSITION_TYPE)PositionGetInteger(POSITION_TYPE)),
               PositionGetDouble(POSITION_VOLUME),
               PositionGetInteger(POSITION_MAGIC),
               _Symbol);
   return(true);
  }

//+------------------------------------------------------------------+
//| Sortie temps : ferme au marché toute position de l'EA dont la    |
//| bougie d'ouverture est à l'indice MaxBarsInTrade + 1 ou au-delà  |
//+------------------------------------------------------------------+
void ApplyTimeExit()
  {
   for(int i = PositionsTotal() - 1; i >= 0; i--)
     {
      ulong ticket = PositionGetTicket(i);
      if(ticket == 0 || !IsOwnSelectedPosition())
         continue;

      datetime openTime = (datetime)PositionGetInteger(POSITION_TIME);

      ResetLastError();
      int barsSinceOpen = iBarShift(_Symbol, PERIOD_M1, openTime);
      if(barsSinceOpen < 0)
        {
         PrintFormat("Sortie temps : iBarShift a échoué pour la position #%I64u (code %d), nouvel essai à la prochaine bougie.",
                     ticket, GetLastError());
         continue;
        }

      if(barsSinceOpen < MaxBarsInTrade + 1)
         continue;

      PrintFormat("Sortie temps : position #%I64u ouverte à %s, indice de bougie %d >= %d. Fermeture au marché.",
                  ticket, TimeToString(openTime, TIME_DATE | TIME_SECONDS), barsSinceOpen, MaxBarsInTrade + 1);
      CloseOwnPosition(ticket);
     }
  }

//+------------------------------------------------------------------+
//| Code retour considéré comme un succès                            |
//+------------------------------------------------------------------+
bool IsSuccessRetcode(const uint retcode)
  {
   return(retcode == TRADE_RETCODE_DONE ||
          retcode == TRADE_RETCODE_DONE_PARTIAL ||
          retcode == TRADE_RETCODE_PLACED);
  }

//+------------------------------------------------------------------+
//| Fermeture au marché d'une position, avec contrôle du retour      |
//+------------------------------------------------------------------+
bool CloseOwnPosition(const ulong ticket)
  {
   ResetLastError();
   bool sent    = g_trade.PositionClose(ticket);
   uint retcode = g_trade.ResultRetcode();

   if(!sent || !IsSuccessRetcode(retcode))
     {
      PrintFormat("ÉCHEC de la fermeture de #%I64u | retcode %u (%s) | code erreur %d. Nouvel essai à la prochaine bougie.",
                  ticket, retcode, g_trade.ResultRetcodeDescription(), GetLastError());
      return(false);
     }

   if(retcode == TRADE_RETCODE_DONE_PARTIAL)
      PrintFormat("Fermeture PARTIELLE de #%I64u (%g lot exécuté) ; le reliquat sera fermé à la prochaine bougie.",
                  ticket, g_trade.ResultVolume());

   PrintFormat("Position #%I64u fermée | deal #%I64u | prix %s | retcode %u (%s).",
               ticket, g_trade.ResultDeal(), FormatPrice(g_trade.ResultPrice()),
               retcode, g_trade.ResultRetcodeDescription());
   return(true);
  }

//+------------------------------------------------------------------+
//| Lit la valeur du buffer 0 d'un indicateur à l'indice donné       |
//+------------------------------------------------------------------+
bool ReadIndicatorValue(const int handle, const int shift, const string name, double &value)
  {
   double buffer[];
   value = 0.0;

   ResetLastError();
   int copied = CopyBuffer(handle, 0, shift, 1, buffer);
   if(copied != 1)
     {
      PrintFormat("Lecture de %s[%d] impossible (copié %d, code %d) ; bougie ignorée.",
                  name, shift, copied, GetLastError());
      return(false);
     }

   value = buffer[0];
   if(value == EMPTY_VALUE || !MathIsValidNumber(value))
     {
      PrintFormat("Valeur de %s[%d] non disponible ; bougie ignorée.", name, shift);
      return(false);
     }

   return(true);
  }

//+------------------------------------------------------------------+
//| True Range d'une bougie                                          |
//| TR = max(haut, clôture précédente) - min(bas, clôture précédente)|
//+------------------------------------------------------------------+
double TrueRange(const double high, const double low, const double prevClose)
  {
   return(MathMax(high, prevClose) - MathMin(low, prevClose));
  }

//+------------------------------------------------------------------+
//| ATR de Wilder, sans iATR                                         |
//| rates[] est en ordre chronologique : rates[0] = plus ancienne    |
//| bougie, dernier élément = bougie 1 (dernière bougie clôturée).   |
//| - Le True Range de rates[k] utilise la clôture de rates[k-1] :   |
//|   la fenêtre fournit donc ArraySize(rates) - 1 True Range.       |
//| - Amorçage : moyenne simple des `period` premiers True Range.    |
//| - Puis : ATR = (ATR précédent x (period - 1) + TR) / period,     |
//|   jusqu'à la bougie 1 incluse. Le résultat est ATR[1].           |
//+------------------------------------------------------------------+
bool ComputeWilderATR(const MqlRates &rates[], const int period, double &atr)
  {
   int total = ArraySize(rates);
   atr = 0.0;

   if(period < 1 || total < period + 1)
      return(false);

//--- Amorçage par la moyenne simple des `period` premiers True Range
   double sum = 0.0;
   for(int k = 1; k <= period; k++)
      sum += TrueRange(rates[k].high, rates[k].low, rates[k - 1].close);
   atr = sum / period;

//--- Lissage de Wilder sur le reste de la fenêtre
   for(int k = period + 1; k < total; k++)
     {
      double tr = TrueRange(rates[k].high, rates[k].low, rates[k - 1].close);
      atr = (atr * (period - 1) + tr) / period;
     }

   return(true);
  }

//+------------------------------------------------------------------+
//| Arrondi d'un prix au pas de cotation puis à _Digits              |
//+------------------------------------------------------------------+
double RoundPrice(const double price)
  {
   double tickSize = SymbolInfoDouble(_Symbol, SYMBOL_TRADE_TICK_SIZE);
   double rounded  = price;
   if(tickSize > 0.0)
      rounded = MathRound(price / tickSize) * tickSize;
   return(NormalizeDouble(rounded, _Digits));
  }

//+------------------------------------------------------------------+
//| Prix formaté avec _Digits décimales                              |
//+------------------------------------------------------------------+
string FormatPrice(const double price)
  {
   return(DoubleToString(price, _Digits));
  }

//+------------------------------------------------------------------+
//| Recherche d'un signal sur la bougie 1 et envoi de l'ordre        |
//+------------------------------------------------------------------+
void CheckForEntry()
  {
//--- Compte netting : ne jamais modifier la position d'un autre EA ou une position manuelle
   if(ForeignNettingPositionExists())
      return;

//--- 1. Bougies clôturées : ATRPeriod x ATR_WARMUP_FACTOR True Range + 1 bougie pour la première
//---    clôture précédente. La dernière bougie copiée est la bougie 1 (dernière clôturée).
   int barsNeeded = ATRPeriod * ATR_WARMUP_FACTOR + 1;
   MqlRates rates[];

   ResetLastError();
   int copied = CopyRates(_Symbol, PERIOD_M1, 1, barsNeeded, rates);
   if(copied < barsNeeded)
     {
      PrintFormat("Historique M1 insuffisant (%d/%d bougies, code %d) ; bougie ignorée.",
                  copied, barsNeeded, GetLastError());
      return;
     }

   int    last   = copied - 1;               // index de la bougie 1
   double close1 = rates[last].close;        // close[1]
   double close2 = rates[last - 1].close;    // close[2]

//--- 2. Indicateurs sur les bougies 1 et 2
   double fast1 = 0.0, fast2 = 0.0, slow1 = 0.0, rsi1 = 0.0;
   if(!ReadIndicatorValue(g_hFastEMA, 1, "EMA rapide", fast1))
      return;
   if(!ReadIndicatorValue(g_hFastEMA, 2, "EMA rapide", fast2))
      return;
   if(!ReadIndicatorValue(g_hSlowEMA, 1, "EMA lente", slow1))
      return;
   if(UseRSIFilter && !ReadIndicatorValue(g_hRSI, 1, "RSI", rsi1))
      return;

//--- 3. Conditions d'entrée
   bool longSignal  = (fast1 > slow1) && (close1 > fast1) && (close2 <= fast2) &&
                      (!UseRSIFilter || rsi1 > RSI_MIDLINE);
   bool shortSignal = (fast1 < slow1) && (close1 < fast1) && (close2 >= fast2) &&
                      (!UseRSIFilter || rsi1 < RSI_MIDLINE);

//--- Filtre de sens
   if(Direction == SCALPER_DIR_SHORT)
      longSignal = false;
   if(Direction == SCALPER_DIR_LONG)
      shortSignal = false;

   if(!longSignal && !shortSignal)
      return;

   ENUM_ORDER_TYPE orderType = longSignal ? ORDER_TYPE_BUY : ORDER_TYPE_SELL;
   string          side      = longSignal ? "ACHAT" : "VENTE";

//--- 4. ATR de Wilder à la bougie 1
   double atr1 = 0.0;
   if(!ComputeWilderATR(rates, ATRPeriod, atr1) || atr1 <= 0.0)
     {
      PrintFormat("Signal %s ignoré : ATR[1] invalide (%s).", side, DoubleToString(atr1, _Digits));
      return;
     }

//--- 5. Stop et objectif calculés depuis close[1], pas depuis le prix d'exécution
   double stopDistance = StopATRMult * atr1;
   double sl = 0.0, tp = 0.0;
   if(orderType == ORDER_TYPE_BUY)
     {
      sl = close1 - stopDistance;
      tp = close1 + stopDistance * RewardRisk;
     }
   else
     {
      sl = close1 + stopDistance;
      tp = close1 - stopDistance * RewardRisk;
     }
   sl = RoundPrice(sl);
   tp = RoundPrice(tp);

   PrintFormat("Signal %s | close[1] %s close[2] %s | EMA%d[1] %s EMA%d[2] %s | EMA%d[1] %s | RSI[1] %s | ATR[1] %s | SL %s TP %s",
               side, FormatPrice(close1), FormatPrice(close2),
               FastEMA, FormatPrice(fast1), FastEMA, FormatPrice(fast2),
               SlowEMA, FormatPrice(slow1),
               UseRSIFilter ? DoubleToString(rsi1, 2) : "n/a",
               DoubleToString(atr1, _Digits), FormatPrice(sl), FormatPrice(tp));

//--- 6. Contrôles avant envoi
   MqlTick tick;
   ResetLastError();
   if(!SymbolInfoTick(_Symbol, tick) || tick.bid <= 0.0 || tick.ask <= 0.0)
     {
      PrintFormat("Entrée %s annulée : prix courant indisponible (code %d).", side, GetLastError());
      return;
     }

   if(!CheckStops(orderType, sl, tp, tick))
      return;

   double price = RoundPrice(orderType == ORDER_TYPE_BUY ? tick.ask : tick.bid);

   if(!CheckMargin(orderType, price))
      return;

//--- 7. Ordre au marché avec SL et TP
   SendEntryOrder(orderType, price, sl, tp);
  }

//+------------------------------------------------------------------+
//| Vérifie SYMBOL_TRADE_STOPS_LEVEL et le côté du SL / TP           |
//| Long  : SL et TP sont déclenchés par le Bid -> SL < Bid < TP.    |
//| Short : SL et TP sont déclenchés par l'Ask  -> TP < Ask < SL.    |
//| Chaque distance au prix doit être >= stops level.                |
//+------------------------------------------------------------------+
bool CheckStops(const ENUM_ORDER_TYPE orderType, const double sl, const double tp, const MqlTick &tick)
  {
   long   stopsLevel = SymbolInfoInteger(_Symbol, SYMBOL_TRADE_STOPS_LEVEL);   // en points
   double minDist    = (double)stopsLevel * _Point;
   double tolerance  = _Point * 0.5;                                          // marge d'arrondi flottant
   bool   isBuy      = (orderType == ORDER_TYPE_BUY);
   double ref        = isBuy ? tick.bid : tick.ask;
   string refName    = isBuy ? "Bid" : "Ask";
   string side       = isBuy ? "ACHAT" : "VENTE";
   string reason     = "";

   if(sl <= 0.0 || tp <= 0.0)
      reason = StringFormat("SL (%s) ou TP (%s) non positif", FormatPrice(sl), FormatPrice(tp));
   else
      if(isBuy)
        {
         if(sl >= ref)
            reason = StringFormat("SL %s au-dessus ou au niveau du Bid %s", FormatPrice(sl), FormatPrice(ref));
         else
            if(tp <= ref)
               reason = StringFormat("TP %s au-dessous ou au niveau du Bid %s", FormatPrice(tp), FormatPrice(ref));
            else
               if(ref - sl < minDist - tolerance)
                  reason = StringFormat("SL à %s du Bid, inférieur au stops level de %I64d points (%s)",
                                        FormatPrice(ref - sl), stopsLevel, FormatPrice(minDist));
               else
                  if(tp - ref < minDist - tolerance)
                     reason = StringFormat("TP à %s du Bid, inférieur au stops level de %I64d points (%s)",
                                           FormatPrice(tp - ref), stopsLevel, FormatPrice(minDist));
        }
      else
        {
         if(sl <= ref)
            reason = StringFormat("SL %s au-dessous ou au niveau de l'Ask %s", FormatPrice(sl), FormatPrice(ref));
         else
            if(tp >= ref)
               reason = StringFormat("TP %s au-dessus ou au niveau de l'Ask %s", FormatPrice(tp), FormatPrice(ref));
            else
               if(sl - ref < minDist - tolerance)
                  reason = StringFormat("SL à %s de l'Ask, inférieur au stops level de %I64d points (%s)",
                                        FormatPrice(sl - ref), stopsLevel, FormatPrice(minDist));
               else
                  if(ref - tp < minDist - tolerance)
                     reason = StringFormat("TP à %s de l'Ask, inférieur au stops level de %I64d points (%s)",
                                           FormatPrice(ref - tp), stopsLevel, FormatPrice(minDist));
        }

   if(reason != "")
     {
      PrintFormat("Entrée %s annulée : %s (%s actuel %s).", side, reason, refName, FormatPrice(ref));
      return(false);
     }

   return(true);
  }

//+------------------------------------------------------------------+
//| Vérifie que la marge libre couvre la position à ouvrir           |
//+------------------------------------------------------------------+
bool CheckMargin(const ENUM_ORDER_TYPE orderType, const double price)
  {
   double margin = 0.0;

   ResetLastError();
   if(!OrderCalcMargin(orderType, _Symbol, LotSize, price, margin))
     {
      PrintFormat("Entrée annulée : OrderCalcMargin a échoué (code %d).", GetLastError());
      return(false);
     }

   double freeMargin = AccountInfoDouble(ACCOUNT_MARGIN_FREE);
   if(margin > freeMargin)
     {
      PrintFormat("Entrée annulée : marge requise %.2f > marge libre %.2f pour %g lot.", margin, freeMargin, LotSize);
      return(false);
     }

   return(true);
  }

//+------------------------------------------------------------------+
//| Envoi de l'ordre au marché, SL et TP inclus, contrôle du retour  |
//+------------------------------------------------------------------+
void SendEntryOrder(const ENUM_ORDER_TYPE orderType, const double price, const double sl, const double tp)
  {
   string side = (orderType == ORDER_TYPE_BUY) ? "ACHAT" : "VENTE";

   ResetLastError();
   bool sent    = g_trade.PositionOpen(_Symbol, orderType, LotSize, price, sl, tp, EA_ORDER_COMMENT);
   uint retcode = g_trade.ResultRetcode();

   if(!sent || !IsSuccessRetcode(retcode))
     {
      PrintFormat("ÉCHEC %s %g lot | prix %s SL %s TP %s | retcode %u (%s) | code erreur %d",
                  side, LotSize, FormatPrice(price), FormatPrice(sl), FormatPrice(tp),
                  retcode, g_trade.ResultRetcodeDescription(), GetLastError());
      return;
     }

   if(retcode == TRADE_RETCODE_DONE_PARTIAL)
      PrintFormat("Exécution PARTIELLE : %g lot exécuté sur %g demandé.", g_trade.ResultVolume(), LotSize);

   PrintFormat("%s exécuté | ordre #%I64u deal #%I64u | %g lot à %s | SL %s TP %s | retcode %u (%s)",
               side, g_trade.ResultOrder(), g_trade.ResultDeal(), g_trade.ResultVolume(),
               FormatPrice(g_trade.ResultPrice()), FormatPrice(sl), FormatPrice(tp),
               retcode, g_trade.ResultRetcodeDescription());
  }
//+------------------------------------------------------------------+
