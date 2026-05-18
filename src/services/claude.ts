import Anthropic from '@anthropic-ai/sdk';
import * as FileSystem from 'expo-file-system';
import * as ImageManipulator from 'expo-image-manipulator';
import type { Template } from '../templates';

async function imageToBase64(uri: string): Promise<string> {
  const manipulated = await ImageManipulator.manipulateAsync(
    uri,
    [{ resize: { width: 1568 } }],
    { compress: 0.8, format: ImageManipulator.SaveFormat.JPEG },
  );
  return await FileSystem.readAsStringAsync(manipulated.uri, {
    encoding: FileSystem.EncodingType.Base64,
  });
}

export async function generateDocument(
  apiKey: string,
  template: Template,
  photoUris: string[],
): Promise<string> {
  if (!apiKey) throw new Error('Clé API manquante. Configurez-la dans les paramètres.');
  if (photoUris.length === 0) throw new Error('Aucune photo fournie.');

  const client = new Anthropic({
    apiKey,
    dangerouslyAllowBrowser: true,
  });

  const imageBlocks = await Promise.all(
    photoUris.map(async (uri) => {
      const data = await imageToBase64(uri);
      return {
        type: 'image' as const,
        source: {
          type: 'base64' as const,
          media_type: 'image/jpeg' as const,
          data,
        },
      };
    }),
  );

  const systemPrompt = `Tu es un assistant spécialisé dans la rédaction de documents administratifs français (rapports, procès-verbaux, notes de service).

Ta tâche :
1. Lire attentivement les notes manuscrites présentées sur les photos.
2. Extraire toutes les informations pertinentes (dates, lieux, noms, faits, chiffres).
3. Remplir le modèle de document fourni en respectant sa structure exacte.
4. Si une information n'est pas trouvable dans les notes, écrire [Non renseigné] à la place.
5. Adopter un ton formel et professionnel.
6. Conserver la mise en page du modèle (titres en majuscules, numérotation, séparateurs).
7. Ne pas ajouter de commentaires hors du document : ta réponse doit être uniquement le document rempli.`;

  const userText = `Type de document : ${template.title}
${template.description}

Instructions spécifiques : ${template.promptInstructions}

Modèle vierge à remplir (respecter exactement cette structure) :

${template.blankContent}

Analyse les ${photoUris.length} photo(s) de notes manuscrites ci-jointe(s) et produis le document rempli.`;

  const response = await client.messages.create({
    model: 'claude-opus-4-7',
    max_tokens: 8000,
    thinking: { type: 'adaptive' },
    system: systemPrompt,
    messages: [
      {
        role: 'user',
        content: [...imageBlocks, { type: 'text', text: userText }],
      },
    ],
  });

  const textBlocks = response.content.filter(
    (b): b is Anthropic.TextBlock => b.type === 'text',
  );
  return textBlocks.map((b) => b.text).join('\n');
}
