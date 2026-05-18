export type DocumentType = 'rapport' | 'pv';

export type Template = {
  id: string;
  type: DocumentType;
  title: string;
  description: string;
  blankContent: string;
  promptInstructions: string;
};

export const TEMPLATES: Template[] = [
  {
    id: 'rapport-incident',
    type: 'rapport',
    title: "Rapport d'incident",
    description: "Rapport décrivant un incident, ses circonstances et ses conséquences.",
    blankContent: `RAPPORT D'INCIDENT

Date de l'incident : _______________
Heure : _______________
Lieu : _______________
Rédacteur : _______________

1. PERSONNES IMPLIQUÉES
_______________________________________________

2. DESCRIPTION DE L'INCIDENT
_______________________________________________
_______________________________________________

3. CIRCONSTANCES
_______________________________________________

4. CONSÉQUENCES / DOMMAGES
_______________________________________________

5. MESURES PRISES
_______________________________________________

6. RECOMMANDATIONS
_______________________________________________

Signature : _______________`,
    promptInstructions:
      "Remplis chaque section du rapport d'incident en utilisant les informations des notes manuscrites. Si une information manque, indique [Non renseigné]. Reste factuel et chronologique.",
  },
  {
    id: 'rapport-intervention',
    type: 'rapport',
    title: "Rapport d'intervention",
    description: "Rapport détaillant une intervention technique ou opérationnelle.",
    blankContent: `RAPPORT D'INTERVENTION

Numéro d'intervention : _______________
Date : _______________
Durée : _______________
Intervenant(s) : _______________

1. DEMANDE / MOTIF
_______________________________________________

2. DIAGNOSTIC
_______________________________________________

3. ACTIONS RÉALISÉES
_______________________________________________

4. MATÉRIEL UTILISÉ
_______________________________________________

5. RÉSULTAT
_______________________________________________

6. SUITES À DONNER
_______________________________________________

Signature : _______________`,
    promptInstructions:
      "Remplis le rapport d'intervention en organisant les informations des notes par section. Sois précis sur les actions réalisées et le matériel utilisé.",
  },
  {
    id: 'pv-reunion',
    type: 'pv',
    title: 'Procès-verbal de réunion',
    description: "Compte-rendu officiel d'une réunion avec décisions et actions.",
    blankContent: `PROCÈS-VERBAL DE RÉUNION

Date : _______________
Heure de début : _______________
Heure de fin : _______________
Lieu : _______________

PARTICIPANTS
_______________________________________________

EXCUSÉS
_______________________________________________

ORDRE DU JOUR
1. _______________
2. _______________
3. _______________

POINTS DISCUTÉS

Point 1 : _______________
Discussion :
_______________________________________________
Décision :
_______________________________________________

Point 2 : _______________
Discussion :
_______________________________________________
Décision :
_______________________________________________

ACTIONS À MENER
- _______________ (Responsable : _____, Échéance : _____)

PROCHAINE RÉUNION
Date : _______________

Secrétaire de séance : _______________`,
    promptInstructions:
      'Rédige le procès-verbal en organisant les notes par point de l\'ordre du jour. Identifie clairement les décisions prises et les actions à mener avec leurs responsables.',
  },
  {
    id: 'pv-constatation',
    type: 'pv',
    title: 'Procès-verbal de constatation',
    description: "Document officiel constatant des faits matériels.",
    blankContent: `PROCÈS-VERBAL DE CONSTATATION

Date des constatations : _______________
Heure : _______________
Lieu : _______________
Rédacteur (nom et fonction) : _______________

1. OBJET DE LA CONSTATATION
_______________________________________________

2. PERSONNES PRÉSENTES
_______________________________________________

3. FAITS CONSTATÉS
_______________________________________________
_______________________________________________

4. ÉLÉMENTS MATÉRIELS RELEVÉS
_______________________________________________

5. DÉCLARATIONS RECUEILLIES
_______________________________________________

6. OBSERVATIONS COMPLÉMENTAIRES
_______________________________________________

Clôture du procès-verbal le _______________ à _______________

Signature : _______________`,
    promptInstructions:
      'Rédige le PV de constatation de manière formelle et factuelle. Décris uniquement les faits observés sans interprétation. Utilise le présent ou le passé composé.',
  },
  {
    id: 'note-service',
    type: 'rapport',
    title: 'Note de service',
    description: 'Communication interne formelle à destination du personnel.',
    blankContent: `NOTE DE SERVICE

Date : _______________
De : _______________
À : _______________
Objet : _______________
Référence : _______________

CONTEXTE
_______________________________________________

CONTENU
_______________________________________________
_______________________________________________

INSTRUCTIONS / CONSIGNES
_______________________________________________

DATE D'APPLICATION : _______________

Signature : _______________`,
    promptInstructions:
      "Rédige la note de service avec un ton formel et professionnel. Sois clair et concis sur les consignes données.",
  },
];

export function getTemplateById(id: string): Template | undefined {
  return TEMPLATES.find((t) => t.id === id);
}
