/**
 * HEC Modality Module — classifica a MODALIDADE de um pedido (não o tipo de tarefa).
 *
 * O HEC era mono-modalidade (texto/chat). Este módulo adiciona a dimensão
 * "modalidade" que o 9Router já expõe: chat, image, video, tts, stt, embedding,
 * web-search, web-fetch. Cada modalidade tem um endpoint `/v1/*` e um payload
 * distintos.
 *
 * Fluxo: classifyModality(pedido) → { modality, endpoint, ... }
 * Depois, se modality === 'chat', aplica-se o classifyTask() existente (5 categorias).
 */

// Modalidades → endpoint (base do executor já termina em /v1)
const MODALITIES = {
  chat:       { endpoint: '/chat/completions', label: 'chat' },
  image:      { endpoint: '/images/generations', label: 'geração de imagem' },
  video:      { endpoint: '/videos/generations', label: 'geração de vídeo' },
  tts:        { endpoint: '/audio/speech', label: 'texto→fala' },
  stt:        { endpoint: '/audio/transcriptions', label: 'fala→texto' },
  embedding:  { endpoint: '/embeddings', label: 'embeddings/vetorização' },
  'web-search': { endpoint: '/search', label: 'busca na web' },
  'web-fetch': { endpoint: '/web/fetch', label: 'extração de URL' },
};

// Keywords por modalidade (avaliadas em ordem; a primeira com match vence).
// Ordem importa: modalidades mais específicas vêm antes das genéricas.
const MODALITY_KEYWORDS = [
  {
    modality: 'web-fetch',
    keywords: ['extrair', 'ler a página', 'ler a pagina', 'ler página', 'ler pagina', 'ler url', 'extrair url', 'fetch', 'scrape', 'raspar', 'conteúdo da url', 'conteudo da url', 'conteudo da pagina', 'conteudo da página', 'baixar página', 'baixar pagina', 'extrair texto de', 'trazer o texto de', 'trazer o conteudo', 'resumir esse link', 'resumir este link', 'extract', 'jina', 'firecrawl', 'o que diz essa url', 'o que diz este link']
  },
  {
    modality: 'web-search',
    keywords: ['buscar na web', 'busca na web', 'pesquisar na web', 'pesquisa na web', 'buscar na internet', 'pesquisar na internet', 'search web', 'web search', 'pesquisar sobre', 'buscar sobre', 'procurar na web', 'procurar na internet', 'consulta web', 'grounding', 'busca online', 'pesquisa online']
  },
  {
    modality: 'embedding',
    keywords: ['embedding', 'embeddings', 'vetorizar', 'vetorização', 'vetorizacao', 'vetores de texto', 'vectorizar', 'busca semântica', 'busca semantica', 'similaridade semantica', 'vectorize', 'indexar semanticamente', 'gerar vetor de texto', 'gerar embedding', 'criar embedding']
  },
  {
    modality: 'image',
    keywords: ['gerar imagem', 'gerar uma imagem', 'criar imagem', 'criar uma imagem', 'desenhar', 'desenhe', 'imagem de', 'gerar figura', 'gerar ilustração', 'gerar ilustracao', 'texto para imagem', 'text-to-image', 'txt2img', 'img2img', 'generate image', 'criar arte', 'gerar arte', 'renderizar imagem', 'picture', 'desenho de', 'gerar um logo', 'gerar logo']
  },
  {
    modality: 'video',
    keywords: ['gerar vídeo', 'gerar video', 'criar vídeo', 'criar video', 'txt2vid', 'img2vid', 'texto para vídeo', 'text-to-video', 'gerar animação', 'gerar animacao', 'vídeo de', 'video de']
  },
  {
    modality: 'tts',
    keywords: ['texto para fala', 'text-to-speech', 'tts', 'narrar', 'narração', 'narracao', 'ler em voz alta', 'falar o texto', 'gerar áudio', 'gerar audio', 'voz para', 'voiceover', 'locução', 'locucao', 'transformar texto em voz', 'converter texto em voz', 'transformar em voz', 'converter em voz', 'falar em voz', 'speech', 'falar', 'audio de', 'áudio de', 'em voz', 'voz de']
  },
  {
    modality: 'stt',
    keywords: ['transcrever', 'transcrição', 'transcricao', 'fala para texto', 'speech-to-text', 'stt', 'transcrever áudio', 'transcrever audio', 'legendar', 'legenda do áudio', 'whisper', 'transcrever o arquivo', 'transcrever arquivo', 'transcrever gravação', 'transcrever gravacao', 'subtitle', 'subtítulos', 'converter áudio em texto', 'converter audio em texto']
  },
  // chat é o fallback default (não precisa de keywords)
];

/**
 * Classifica a modalidade de um pedido.
 * Retorna { modality, endpoint, label }.
 * Padrão: 'chat'.
 */
function classifyModality(description) {
  const lower = (description || '').toLowerCase();
  for (const entry of MODALITY_KEYWORDS) {
    for (const kw of entry.keywords) {
      if (lower.includes(kw)) {
        return { modality: entry.modality, ...MODALITIES[entry.modality] };
      }
    }
  }
  return { modality: 'chat', ...MODALITIES.chat };
}

function getModalityDefinitions() {
  return Object.entries(MODALITIES).map(([modality, def]) => ({
    modality,
    endpoint: def.endpoint,
    label: def.label,
    keywords: (MODALITY_KEYWORDS.find(k => k.modality === modality)?.keywords || []).slice(0, 8)
  }));
}

function isChat(modality) {
  return modality === 'chat';
}

module.exports = { classifyModality, getModalityDefinitions, isChat, MODALITIES, MODALITY_KEYWORDS };
