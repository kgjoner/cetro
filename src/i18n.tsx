import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

export type Language = 'en' | 'pt-BR' | 'es';
export type LanguagePreference = 'system' | Language;

const languageNames: Record<LanguagePreference, string> = {
  system: 'System default',
  en: 'English',
  'pt-BR': 'Português (Brasil)',
  es: 'Español',
};

const dictionaries: Record<Exclude<Language, 'en'>, Record<string, string>> = {
  'pt-BR': {
    'System default': 'Padrão do sistema',
    'Rule your life': 'Governe sua vida',
    'PERSONAL WORKSPACE': 'ÁREA DE TRABALHO PESSOAL',
    'Work board': 'Quadro',
    'Completed items': 'Itens concluídos',
    Settings: 'Configurações',
    'Stored on this device': 'Armazenado neste dispositivo',
    Personal: 'Pessoal',
    Workspace: 'Área de trabalho',
    Board: 'Quadro',
    Local: 'Local',
    'Main navigation': 'Navegação principal',
    'Minimize window': 'Minimizar janela',
    Minimize: 'Minimizar',
    'Restore window': 'Restaurar janela',
    'Maximize window': 'Maximizar janela',
    Restore: 'Restaurar',
    Maximize: 'Maximizar',
    'Close window': 'Fechar janela',
    Close: 'Fechar',
    'Keep each level of work moving.':
      'Mantenha cada nível de trabalho em andamento.',
    'New item': 'Novo item',
    Level: 'Nível',
    'Choose item level': 'Escolha o nível do item',
    item: 'item',
    items: 'itens',
    Backlog: 'Pendências',
    'Waiting execution': 'Aguardando execução',
    Execution: 'Execução',
    'Waiting validation': 'Aguardando validação',
    Validation: 'Validação',
    Done: 'Concluído',
    Canceled: 'Cancelado',
    Goal: 'Objetivo',
    Area: 'Área',
    Project: 'Projeto',
    Initiative: 'Iniciativa',
    Task: 'Tarefa',
    Retry: 'Tentar novamente',
    'Dismiss error': 'Dispensar erro',
    'Loading items': 'Carregando itens',
    'No items': 'Nenhum item',
    'No {type} items yet': 'Ainda não há itens de {type}',
    'Create an item to start organizing this level.':
      'Crie um item para começar a organizar este nível.',
    'No due date': 'Sem prazo',
    'Updated {time}': 'Atualizado {time}',
    'Close item details': 'Fechar detalhes do item',
    'Item title': 'Título do item',
    'Start date': 'Data de início',
    'Due date': 'Prazo',
    'Target date': 'Previsão',
    Created: 'Criado',
    Updated: 'Atualizado',
    'Set when saved': 'Definido ao salvar',
    Status: 'Status',
    Cancel: 'Cancelar',
    'Saving…': 'Salvando…',
    'Create item': 'Criar item',
    'Save changes': 'Salvar alterações',
    'Discard your unsaved changes?': 'Descartar as alterações não salvas?',
    Description: 'Descrição',
    Edit: 'Editar',
    Preview: 'Pré-visualizar',
    'Add context, notes, or next steps…':
      'Adicione contexto, notas ou próximos passos…',
    'Description in Markdown': 'Descrição em Markdown',
    'Markdown preview': 'Pré-visualização de Markdown',
    'Nothing to preview yet.': 'Nada para pré-visualizar.',
    'Markdown supported': 'Markdown compatível',
    'Description view': 'Visualização da descrição',
    Title: 'Título',
    'Review finished and canceled work.':
      'Revise o trabalho concluído e cancelado.',
    'Search items': 'Buscar itens',
    'Search completed items': 'Buscar itens concluídos',
    'Search by title': 'Buscar por título',
    Type: 'Tipo',
    'Filter by type': 'Filtrar por tipo',
    'All types': 'Todos os tipos',
    'Loading completed items…': 'Carregando itens concluídos…',
    'No {status} items match.': 'Nenhum item com status {status} corresponde.',
    'Adjust how your work board behaves.':
      'Ajuste o funcionamento do seu quadro de trabalho.',
    'Keep done items on the work board':
      'Manter itens concluídos no quadro de trabalho',
    'Done items are removed from the board after this period. You can still find them in Completed items.':
      'Os itens concluídos são removidos do quadro após este período. Você ainda pode encontrá-los em Itens concluídos.',
    'Keep for': 'Manter por',
    'Keep done items on the work board for':
      'Manter itens concluídos no quadro de trabalho por',
    Language: 'Idioma',
    'Choose the language used throughout Cetro.':
      'Escolha o idioma usado em todo o Cetro.',
    '1 day': '1 dia',
    '1 week': '1 semana',
    '2 weeks': '2 semanas',
    '1 month': '1 mês',
    '1 quarter': '1 trimestre',
    'status board': 'quadro de status',
    'More options for': 'Mais opções para',
    'just now': 'agora mesmo',
    '{count}m ago': 'há {count} min',
    '{count}h ago': 'há {count} h',
    '{count}d ago': 'há {count} d',
    'Could not save setting: {error}':
      'Não foi possível salvar a configuração: {error}',
    'Could not save item: {error}': 'Não foi possível salvar o item: {error}',
    'Could not change status: {error}':
      'Não foi possível alterar o status: {error}',
  },
  es: {
    'System default': 'Predeterminado del sistema',
    'Rule your life': 'Gobierna tu vida',
    'PERSONAL WORKSPACE': 'ESPACIO DE TRABAJO PERSONAL',
    'Work board': 'Tablero de trabajo',
    'Completed items': 'Elementos completados',
    Settings: 'Configuración',
    'Stored on this device': 'Guardado en este dispositivo',
    Personal: 'Personal',
    Workspace: 'Espacio de trabajo',
    Board: 'Tablero',
    Local: 'Local',
    'Main navigation': 'Navegación principal',
    'Minimize window': 'Minimizar ventana',
    Minimize: 'Minimizar',
    'Restore window': 'Restaurar ventana',
    'Maximize window': 'Maximizar ventana',
    Restore: 'Restaurar',
    Maximize: 'Maximizar',
    'Close window': 'Cerrar ventana',
    Close: 'Cerrar',
    'Keep each level of work moving.':
      'Mantén en marcha cada nivel de trabajo.',
    'New item': 'Nuevo elemento',
    Level: 'Nivel',
    'Choose item level': 'Elegir nivel del elemento',
    item: 'elemento',
    items: 'elementos',
    Backlog: 'Pendiente',
    'Waiting execution': 'En espera de ejecución',
    Execution: 'Ejecución',
    'Waiting validation': 'En espera de validación',
    Validation: 'Validación',
    Done: 'Completado',
    Canceled: 'Cancelado',
    Goal: 'Meta',
    Area: 'Área',
    Project: 'Proyecto',
    Initiative: 'Iniciativa',
    Task: 'Tarea',
    Retry: 'Reintentar',
    'Dismiss error': 'Descartar error',
    'Loading items': 'Cargando elementos',
    'No items': 'No hay elementos',
    'No {type} items yet': 'Aún no hay elementos de {type}',
    'Create an item to start organizing this level.':
      'Crea un elemento para empezar a organizar este nivel.',
    'No due date': 'Sin fecha límite',
    'Updated {time}': 'Actualizado {time}',
    'Close item details': 'Cerrar detalles del elemento',
    'Item title': 'Título del elemento',
    'Start date': 'Fecha de inicio',
    'Due date': 'Fecha límite',
    'Target date': 'Fecha objetivo',
    Created: 'Creado',
    Updated: 'Actualizado',
    'Set when saved': 'Se establece al guardar',
    Status: 'Estado',
    Cancel: 'Cancelar',
    'Saving…': 'Guardando…',
    'Create item': 'Crear elemento',
    'Save changes': 'Guardar cambios',
    'Discard your unsaved changes?': '¿Descartar los cambios sin guardar?',
    Description: 'Descripción',
    Edit: 'Editar',
    Preview: 'Vista previa',
    'Add context, notes, or next steps…':
      'Añade contexto, notas o próximos pasos…',
    'Description in Markdown': 'Descripción en Markdown',
    'Markdown preview': 'Vista previa de Markdown',
    'Nothing to preview yet.': 'No hay nada que previsualizar.',
    'Markdown supported': 'Compatible con Markdown',
    'Description view': 'Vista de descripción',
    Title: 'Título',
    'Review finished and canceled work.':
      'Revisa el trabajo terminado y cancelado.',
    'Search items': 'Buscar elementos',
    'Search completed items': 'Buscar elementos completados',
    'Search by title': 'Buscar por título',
    Type: 'Tipo',
    'Filter by type': 'Filtrar por tipo',
    'All types': 'Todos los tipos',
    'Loading completed items…': 'Cargando elementos completados…',
    'No {status} items match.': 'Ningún elemento con estado {status} coincide.',
    'Adjust how your work board behaves.':
      'Ajusta el funcionamiento de tu tablero de trabajo.',
    'Keep done items on the work board':
      'Mantener elementos completados en el tablero',
    'Done items are removed from the board after this period. You can still find them in Completed items.':
      'Los elementos completados se quitan del tablero después de este período. Aún puedes encontrarlos en Elementos completados.',
    'Keep for': 'Mantener durante',
    'Keep done items on the work board for':
      'Mantener elementos completados en el tablero durante',
    Language: 'Idioma',
    'Choose the language used throughout Cetro.':
      'Elige el idioma que se usará en todo Cetro.',
    '1 day': '1 día',
    '1 week': '1 semana',
    '2 weeks': '2 semanas',
    '1 month': '1 mes',
    '1 quarter': '1 trimestre',
    'status board': 'tablero de estado',
    'More options for': 'Más opciones para',
    'just now': 'ahora mismo',
    '{count}m ago': 'hace {count} min',
    '{count}h ago': 'hace {count} h',
    '{count}d ago': 'hace {count} d',
    'Could not save setting: {error}':
      'No se pudo guardar la configuración: {error}',
    'Could not save item: {error}': 'No se pudo guardar el elemento: {error}',
    'Could not change status: {error}': 'No se pudo cambiar el estado: {error}',
  },
};

export function detectSystemLanguage(
  languages: readonly string[] = navigator.languages,
): Language {
  for (const language of languages) {
    const normalized = language.toLowerCase();
    if (normalized.startsWith('pt')) return 'pt-BR';
    if (normalized.startsWith('es')) return 'es';
  }
  return 'en';
}

type I18nContextValue = {
  language: Language;
  preference: LanguagePreference;
  setPreference: (language: LanguagePreference) => void;
  t: (key: string, values?: Record<string, string | number>) => string;
};
const I18nContext = createContext<I18nContextValue | null>(null);
const STORAGE_KEY = 'cetro.language';

export function I18nProvider({ children }: { children: ReactNode }) {
  const [preference, setPreferenceState] = useState<LanguagePreference>(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved === 'en' || saved === 'pt-BR' || saved === 'es'
      ? saved
      : 'system';
  });
  const [systemLanguage, setSystemLanguage] = useState(() =>
    detectSystemLanguage(),
  );
  const language = preference === 'system' ? systemLanguage : preference;

  useEffect(() => {
    const update = () => setSystemLanguage(detectSystemLanguage());
    window.addEventListener('languagechange', update);
    document.documentElement.lang = language;
    document.title = `Cetro — ${translate(language, 'Work board')}`;
    return () => window.removeEventListener('languagechange', update);
  }, [language]);

  const value = useMemo<I18nContextValue>(
    () => ({
      language,
      preference,
      setPreference: (next) => {
        localStorage.setItem(STORAGE_KEY, next);
        setPreferenceState(next);
      },
      t: (key, values) => {
        let translated =
          language === 'en' ? key : (dictionaries[language][key] ?? key);
        for (const [name, replacement] of Object.entries(values ?? {}))
          translated = translated.replace(`{${name}}`, String(replacement));
        return translated;
      },
    }),
    [language, preference],
  );
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  const context = useContext(I18nContext);
  if (!context) throw new Error('useI18n must be used inside I18nProvider');
  return context;
}

export function translate(
  language: Language,
  key: string,
  values?: Record<string, string | number>,
) {
  let translated =
    language === 'en' ? key : (dictionaries[language][key] ?? key);
  for (const [name, replacement] of Object.entries(values ?? {}))
    translated = translated.replace(`{${name}}`, String(replacement));
  return translated;
}

export function translateError(language: Language, message: string) {
  for (const prefix of [
    'Could not save setting: ',
    'Could not save item: ',
    'Could not change status: ',
  ]) {
    if (message.startsWith(prefix))
      return translate(language, `${prefix.trimEnd()} {error}`, {
        error: message.slice(prefix.length),
      });
  }
  return message;
}

export { languageNames };
