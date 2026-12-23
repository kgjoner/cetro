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
    Dismiss: 'Dispensar',
    Tags: 'Etiquetas',
    Removed: 'Removida',
    'No tags attached.': 'Nenhuma etiqueta vinculada.',
    'Search or create tags': 'Buscar ou criar etiquetas',
    'Search or create tags…': 'Buscar ou criar etiquetas…',
    'Set a tag color': 'Definir uma cor para a etiqueta',
    'New tag color': 'Nova cor da etiqueta',
    'Add tag': 'Adicionar etiqueta',
    'Type a fresh name to create a new tag': 'Digite o nome de uma nova etiqueta',
    'Available tags': 'Etiquetas disponíveis',
    'This will remove the tag from all active work items.': 'Isso removerá a etiqueta de todos os itens ativos.',
    'Removal option': 'Opção de remoção',
    'Keep tag on active work items': 'Manter a etiqueta nos itens ativos',
    'Remove from all active work items': 'Remover de todos os itens ativos',
    'Remove from Canceled work items': 'Remover dos itens cancelados',
    'Edit tag "{name}"': 'Editar etiqueta "{name}"',
    'Creating…': 'Criando…',
    'Create "{name}"': 'Criar "{name}"',
    'Detach tag "{name}"': 'Desvincular etiqueta "{name}"',
    'Restored removed tag "{name}"': 'Etiqueta removida "{name}" restaurada',
    'Shared labels for every level of work.': 'Rótulos compartilhados por todos os níveis de trabalho.',
    'Loading tags…': 'Carregando etiquetas…',
    'No active tags yet. Create one from an item.': 'Ainda não há etiquetas ativas. Crie uma a partir de um item.',
    'Tag name': 'Nome da etiqueta',
    '{open} open · {finished} finished': '{open} abertos · {finished} concluídos',
    'Use tag color': 'Usar cor da etiqueta',
    'Color for {name}': 'Cor de {name}',
    Save: 'Salvar',
    'Remove tag "{name}"': 'Remover etiqueta "{name}"',
    Remove: 'Remover',
    'Removed tags': 'Etiquetas removidas',
    'Remove tag "{name}"?': 'Remover a etiqueta "{name}"?',
    '{count} finished items (Done or Canceled) will keep this tag to preserve history.':
      '{count} itens concluídos (Concluídos ou Cancelados) manterão esta etiqueta para preservar o histórico.',
    'Also remove from {count} open items': 'Também remover de {count} itens abertos',
    'Only attached to finished items': 'Vinculada somente a itens concluídos',
    'Removing…': 'Removendo…',
    'Remove tag': 'Remover etiqueta',
    Restore: 'Restaurar',
    'Available update': 'Atualização disponível',
    'Version {version} is available.': 'A versão {version} está disponível.',
    'View release': 'Ver versão',
    'Could not open the release page.': 'Não foi possível abrir a página da versão.',
    Updates: 'Atualizações',
    'Installed version': 'Versão instalada',
    'Checking for updates…': 'Verificando atualizações…',
    'Check for updates': 'Verificar atualizações',
    'Update now': 'Atualizar agora',
    'Preparing update…': 'Preparando atualização…',
    'Downloading update…': 'Baixando atualização…',
    'Downloading update… {progress}%': 'Baixando atualização… {progress}%',
    'Installing update…': 'Instalando atualização…',
    'Could not install the update. Try again or use the release page.':
      'Não foi possível instalar a atualização. Tente novamente ou use a página da versão.',
    'Cetro is up to date.': 'O Cetro está atualizado.',
    'Could not check for updates. Try again later.': 'Não foi possível verificar atualizações. Tente novamente mais tarde.',
    'No backup set': 'Sem backup configurado',
    'Backed up': 'Backup atualizado',
    'Storage details': 'Detalhes do armazenamento',
    'Last backup': 'Último backup',
    'No backup yet': 'Nenhum backup ainda',
    'Manage storage': 'Gerenciar armazenamento',
    'If you start a new database, your current one will stay in its folder. You can point the data folder back to it anytime and pick up where you left off.': 'Se você iniciar um novo banco de dados, o atual continuará na pasta dele. Você pode selecionar essa pasta novamente a qualquer momento e continuar de onde parou.',
    Change: 'Alterar',
    'Change {folder}': 'Alterar {folder}',
    'Choose where Cetro stores your database.': 'Escolha onde o Cetro armazena seu banco de dados.',
    'Disable': 'Desativar',
    General: 'Geral',
    'Select folder': 'Selecionar pasta',
    'Folder path': 'Caminho da pasta',
    Go: 'Ir',
    'Parent folder': 'Pasta superior',
    'No subfolders': 'Nenhuma subpasta',
    'Data storage': 'Armazenamento de dados',
    'Data folder': 'Pasta de dados',
    'Backup folder': 'Pasta de backup',
    'Optional. Cetro keeps the five most recent automatic backups.':
      'Opcional. O Cetro mantém os cinco backups automáticos mais recentes.',
    'No backup folder selected': 'Nenhuma pasta de backup selecionada',
    'Change data folder': 'Alterar pasta de dados',
    'This folder already contains a Cetro database. Load it to continue.':
      'Esta pasta já contém um banco de dados do Cetro. Carregue-o para continuar.',
    'Choose whether to copy your current data or start with an empty database.':
      'Escolha entre copiar seus dados atuais ou iniciar um banco vazio.',
    'Load database': 'Carregar banco de dados',
    'Start new database': 'Criar banco de dados',
    'Migrate data': 'Migrar dados',
    'Backup failed': 'Falha no backup',
    'Backup pending': 'Backup pendente',
    'Item breadcrumb': 'Caminho do item',
    'System default': 'Padrão do sistema',
    'Rule your life': 'Governe sua vida',
    'PERSONAL WORKSPACE': 'ÁREA DE TRABALHO',
    'Work board': 'Quadro',
    'Archive': 'Arquivo',
    Settings: 'Configurações',
    Personal: 'Pessoal',
    Workspace: 'Área de trabalho',
    Board: 'Quadro',
    'Main navigation': 'Navegação principal',
    'Minimize window': 'Minimizar janela',
    Minimize: 'Minimizar',
    'Restore window': 'Restaurar janela',
    'Maximize window': 'Maximizar janela',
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
    Backlog: 'Incubação',
    'To Do': 'Pendências',
    Refinement: 'Refinamento',
    'Parent statuses were updated automatically.': 'Os status dos itens superiores foram atualizados automaticamente.',
    'Finish or cancel all child items before marking this item Done or Canceled.': 'Conclua ou cancele todos os itens filhos antes de concluir ou cancelar este item.',
    Active: 'Ativo',
    Suspended: 'Suspenso',
    Execution: 'Execução',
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
    'Color inherited from parent.': 'Cor herdada do item superior.',
    'Lean cards': 'Cartões compactos',
    'Hide items under inactive parents': 'Ocultar itens sob itens superiores inativos',
    hidden: 'ocultos',
    'Created under an inactive parent - hidden by current filter':
      'Criado sob um item superior inativo - oculto pelo filtro atual',
    'No due date': 'Sem prazo',
    'Close item details': 'Fechar detalhes do item',
    'Item title': 'Título do item',
    'Start date': 'Data de início',
    'Due date': 'Prazo',
    'Target date': 'Previsão',
    Created: 'Criado',
    Updated: 'Atualizado',
    'Set when saved': 'Definido ao salvar',
    Status: 'Status',
    Priority: 'Prioridade',
    Color: 'Cor',
    Clear: 'Limpar',
    'No priority': 'Sem prioridade',
    highest: 'Mais alta',
    high: 'Alta',
    medium: 'Média',
    low: 'Baixa',
    lowest: 'Mais baixa',
    Cancel: 'Cancelar',
    'Saving…': 'Salvando…',
    'Create item': 'Criar item',
    'Save changes': 'Salvar alterações',
    'Discard your unsaved changes?': 'Descartar as alterações não salvas?',
    'Keep editing': 'Continuar editando',
    'Discard changes': 'Descartar alterações',
    'Your changes have not been saved.': 'Suas alterações não foram salvas.',
    Description: 'Descrição',
    Edit: 'Editar',
    Preview: 'Pré-visualizar',
    'Add context, notes, or next steps…':
      'Adicione contexto, notas ou próximos passos…',
    'Description in Markdown': 'Descrição em Markdown',
    'Markdown preview': 'Pré-visualização de Markdown',
    'Nothing to preview yet.': 'Nada para pré-visualizar.',
    'Markdown supported': 'Markdown compatível',
    'Tab indents. Press Escape, then Tab to leave the editor.': 'Tab recua o texto. Pressione Esc e depois Tab para sair do editor.',
    'Filter by parent': 'Filtrar por item superior',
    'No items match this parent': 'Nenhum item corresponde a este superior',
    'Choose another parent or clear the filter.':
      'Escolha outro superior ou limpe o filtro.',
    Parent: 'Item superior',
    Children: 'Itens filhos',
    'Parent and children': 'Item superior e filhos',
    'Search parent items…': 'Buscar itens superiores…',
    'Search parent items': 'Buscar itens superiores',
    'No matching parent items': 'Nenhum item superior correspondente',
    'No higher item type is available.':
      'Não há tipo de item superior disponível.',
    'Remove parent': 'Remover item superior',
    'No child items yet.': 'Ainda não há itens filhos.',
    'Display all': 'Exibir todos',
    'Add child': 'Adicionar filho',
    'Search existing items or type a title to create...': 'Busque itens existentes ou digite um título para criar...',
    '+ Create new child': '+ Criar novo filho',
    '+ Create "{query}"': '+ Criar "{query}"',
    Create: 'Criar',
    'Unparented items': 'Itens sem item superior',
    "No unparented items match. Items that already have a parent aren't shown.": 'Nenhum item sem item superior corresponde. Itens que já têm item superior não são mostrados.',
    Undo: 'Desfazer',
    'Added item #{id}': 'Item #{id} adicionado',
    'Added item #{id} · Parent is {status}': 'Item #{id} adicionado · Item superior está {status}',
    'Search children…': 'Buscar itens filhos…',
    'Search children': 'Buscar itens filhos',
    'No matching child items': 'Nenhum item filho correspondente',
    'Showing {shown} of {total}': 'Exibindo {shown} de {total}',
    Back: 'Voltar',
    'Back to previous item': 'Voltar ao item anterior',
    'Description view': 'Visualização da descrição',
    'Item actions': 'Ações do item',
    'Changing type will reset the status to Backlog.': 'Alterar o tipo redefinirá o status para Backlog.',
    'Change type': 'Alterar tipo',
    OK: 'OK',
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
    'Done items are removed from the board after this period. You can still find them in Archive.':
      'Os itens concluídos são removidos do quadro após este período. Você ainda pode encontrá-los em Arquivo.',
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
    'just now': 'há pouco',
    '{count}m ago': 'há {count}min',
    '{count}h ago': 'há {count}h',
    '{count}d ago': 'há {count}d',
    'Could not save setting: {error}':
      'Não foi possível salvar a configuração: {error}',
    'Could not save item: {error}': 'Não foi possível salvar o item: {error}',
    'Could not change status: {error}':
      'Não foi possível alterar o status: {error}',
  },
  es: {
    Dismiss: 'Descartar',
    Tags: 'Etiquetas',
    Removed: 'Eliminada',
    'No tags attached.': 'No hay etiquetas vinculadas.',
    'Search or create tags': 'Buscar o crear etiquetas',
    'Search or create tags…': 'Buscar o crear etiquetas…',
    'Set a tag color': 'Definir un color para la etiqueta',
    'New tag color': 'Color nuevo de la etiqueta',
    'Add tag': 'Añadir etiqueta',
    'Type a fresh name to create a new tag': 'Escriba un nombre nuevo para crear una etiqueta',
    'Available tags': 'Etiquetas disponibles',
    'This will remove the tag from all active work items.': 'Esto eliminará la etiqueta de todos los elementos activos.',
    'Removal option': 'Opción de eliminación',
    'Keep tag on active work items': 'Mantener la etiqueta en los elementos activos',
    'Remove from all active work items': 'Eliminar de todos los elementos activos',
    'Remove from Canceled work items': 'Eliminar de los elementos cancelados',
    'Edit tag "{name}"': 'Editar etiqueta "{name}"',
    'Creating…': 'Creando…',
    'Create "{name}"': 'Crear "{name}"',
    'Detach tag "{name}"': 'Desvincular etiqueta "{name}"',
    'Restored removed tag "{name}"': 'Se restauró la etiqueta eliminada "{name}"',
    'Shared labels for every level of work.': 'Etiquetas compartidas para todos los niveles de trabajo.',
    'Loading tags…': 'Cargando etiquetas…',
    'No active tags yet. Create one from an item.': 'Aún no hay etiquetas activas. Crea una desde un elemento.',
    'Tag name': 'Nombre de la etiqueta',
    '{open} open · {finished} finished': '{open} abiertos · {finished} terminados',
    'Use tag color': 'Usar color de etiqueta',
    'Color for {name}': 'Color de {name}',
    Save: 'Guardar',
    'Remove tag "{name}"': 'Eliminar etiqueta "{name}"',
    Remove: 'Eliminar',
    'Removed tags': 'Etiquetas eliminadas',
    'Remove tag "{name}"?': '¿Eliminar la etiqueta "{name}"?',
    '{count} finished items (Done or Canceled) will keep this tag to preserve history.':
      '{count} elementos terminados (Hechos o Cancelados) conservarán esta etiqueta para preservar el historial.',
    'Also remove from {count} open items': 'Eliminar también de {count} elementos abiertos',
    'Only attached to finished items': 'Vinculada solo a elementos terminados',
    'Removing…': 'Eliminando…',
    'Remove tag': 'Eliminar etiqueta',
    'Available update': 'Actualización disponible',
    'Version {version} is available.': 'La versión {version} está disponible.',
    'View release': 'Ver versión',
    'Could not open the release page.': 'No se pudo abrir la página de la versión.',
    Updates: 'Actualizaciones',
    'Installed version': 'Versión instalada',
    'Checking for updates…': 'Buscando actualizaciones…',
    'Check for updates': 'Buscar actualizaciones',
    'Update now': 'Actualizar ahora',
    'Preparing update…': 'Preparando actualización…',
    'Downloading update…': 'Descargando actualización…',
    'Downloading update… {progress}%': 'Descargando actualización… {progress}%',
    'Installing update…': 'Instalando actualización…',
    'Could not install the update. Try again or use the release page.':
      'No se pudo instalar la actualización. Inténtalo de nuevo o usa la página de la versión.',
    'Cetro is up to date.': 'Cetro está actualizado.',
    'Could not check for updates. Try again later.': 'No se pudieron buscar actualizaciones. Inténtalo más tarde.',
    'No backup set': 'Sin respaldo configurado',
    'Backed up': 'Respaldado',
    'Storage details': 'Detalles del almacenamiento',
    'Last backup': 'Último respaldo',
    'No backup yet': 'Aún no hay respaldos',
    'Manage storage': 'Administrar almacenamiento',
    'If you start a new database, your current one will stay in its folder. You can point the data folder back to it anytime and pick up where you left off.': 'Si inicias una base de datos nueva, la actual seguirá en su carpeta. Puedes volver a seleccionar esa carpeta cuando quieras y continuar donde lo dejaste.',
    Change: 'Cambiar',
    'Change {folder}': 'Cambiar {folder}',
    'Choose where Cetro stores your database.': 'Elige dónde Cetro guarda tu base de datos.',
    'Disable': 'Desactivar',
    General: 'General',
    'Select folder': 'Seleccionar carpeta',
    'Folder path': 'Ruta de la carpeta',
    Go: 'Ir',
    'Parent folder': 'Carpeta superior',
    'No subfolders': 'Sin subcarpetas',
    'Data storage': 'Almacenamiento de datos',
    'Data folder': 'Carpeta de datos',
    'Backup folder': 'Carpeta de respaldo',
    'Optional. Cetro keeps the five most recent automatic backups.':
      'Opcional. Cetro conserva los cinco respaldos automáticos más recientes.',
    'No backup folder selected':
      'No se ha seleccionado una carpeta de respaldo',
    'Change data folder': 'Cambiar carpeta de datos',
    'This folder already contains a Cetro database. Load it to continue.':
      'Esta carpeta ya contiene una base de datos de Cetro. Cárgala para continuar.',
    'Choose whether to copy your current data or start with an empty database.':
      'Elige entre copiar tus datos actuales o iniciar una base de datos vacía.',
    'Load database': 'Cargar base de datos',
    'Start new database': 'Crear base de datos',
    'Migrate data': 'Migrar datos',
    'Backup failed': 'Error de respaldo',
    'Backup pending': 'Respaldo pendiente',
    'Item breadcrumb': 'Ruta del elemento',
    'System default': 'Predeterminado del sistema',
    'Rule your life': 'Gobierna tu vida',
    'PERSONAL WORKSPACE': 'ESPACIO DE TRABAJO PERSONAL',
    'Work board': 'Tablero de trabajo',
    'Archive': 'Archivo',
    Settings: 'Configuración',
    Personal: 'Personal',
    Workspace: 'Espacio de trabajo',
    Board: 'Tablero',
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
    'To Do': 'Por hacer',
    Refinement: 'Refinamiento',
    'Parent statuses were updated automatically.': 'Los estados de los elementos superiores se actualizaron automáticamente.',
    'Finish or cancel all child items before marking this item Done or Canceled.': 'Completa o cancela todos los elementos hijos antes de completar o cancelar este elemento.',
    Active: 'Activo',
    Suspended: 'Suspendido',
    Execution: 'Ejecución',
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
    'Color inherited from parent.': 'Color heredado del elemento superior.',
    'Lean cards': 'Tarjetas compactas',
    'Hide items under inactive parents': 'Ocultar elementos bajo elementos superiores inactivos',
    hidden: 'ocultos',
    'Created under an inactive parent - hidden by current filter':
      'Creado bajo un elemento superior inactivo - oculto por el filtro actual',
    'No due date': 'Sin fecha límite',
    'Close item details': 'Cerrar detalles del elemento',
    'Item title': 'Título del elemento',
    'Start date': 'Fecha de inicio',
    'Due date': 'Fecha límite',
    'Target date': 'Fecha objetivo',
    Created: 'Creado',
    Updated: 'Actualizado',
    'Set when saved': 'Se establece al guardar',
    Status: 'Estado',
    Priority: 'Prioridad',
    Color: 'Color',
    Clear: 'Quitar',
    'No priority': 'Sin prioridad',
    highest: 'Más alta',
    high: 'Alta',
    medium: 'Media',
    low: 'Baja',
    lowest: 'Más baja',
    Cancel: 'Cancelar',
    'Saving…': 'Guardando…',
    'Create item': 'Crear elemento',
    'Save changes': 'Guardar cambios',
    'Discard your unsaved changes?': '¿Descartar los cambios sin guardar?',
    'Keep editing': 'Seguir editando',
    'Discard changes': 'Descartar cambios',
    'Your changes have not been saved.': 'Tus cambios no se han guardado.',
    Description: 'Descripción',
    Edit: 'Editar',
    Preview: 'Vista previa',
    'Add context, notes, or next steps…':
      'Añade contexto, notas o próximos pasos…',
    'Description in Markdown': 'Descripción en Markdown',
    'Markdown preview': 'Vista previa de Markdown',
    'Nothing to preview yet.': 'No hay nada que previsualizar.',
    'Markdown supported': 'Compatible con Markdown',
    'Tab indents. Press Escape, then Tab to leave the editor.': 'Tab aplica sangría. Pulsa Esc y luego Tab para salir del editor.',
    'Filter by parent': 'Filtrar por superior',
    'No items match this parent': 'Ningún elemento coincide con este superior',
    'Choose another parent or clear the filter.':
      'Elige otro superior o borra el filtro.',
    Parent: 'Superior',
    Children: 'Elementos secundarios',
    'Parent and children': 'Elemento superior y secundarios',
    'Search parent items…': 'Buscar elementos superiores…',
    'Search parent items': 'Buscar elementos superiores',
    'No matching parent items': 'No hay elementos superiores coincidentes',
    'No higher item type is available.':
      'No hay un tipo de elemento superior disponible.',
    'Remove parent': 'Quitar elemento superior',
    'No child items yet.': 'Aún no hay elementos secundarios.',
    'Display all': 'Mostrar todos',
    'Add child': 'Añadir elemento secundario',
    'Search existing items or type a title to create...': 'Busca elementos existentes o escribe un título para crear...',
    '+ Create new child': '+ Crear nuevo elemento secundario',
    '+ Create "{query}"': '+ Crear "{query}"',
    Create: 'Crear',
    'Unparented items': 'Elementos sin superior',
    "No unparented items match. Items that already have a parent aren't shown.": 'Ningún elemento sin superior coincide. Los elementos que ya tienen superior no se muestran.',
    Undo: 'Deshacer',
    'Added item #{id}': 'Elemento #{id} añadido',
    'Added item #{id} · Parent is {status}': 'Elemento #{id} añadido · El superior está {status}',
    'Search children…': 'Buscar elementos secundarios…',
    'Search children': 'Buscar elementos secundarios',
    'No matching child items': 'No hay elementos secundarios coincidentes',
    'Showing {shown} of {total}': 'Mostrando {shown} de {total}',
    Back: 'Volver',
    'Back to previous item': 'Volver al elemento anterior',
    'Description view': 'Vista de descripción',
    'Item actions': 'Acciones del elemento',
    'Changing type will reset the status to Backlog.': 'Cambiar el tipo restablecerá el estado a Backlog.',
    'Change type': 'Cambiar tipo',
    OK: 'Aceptar',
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
    'Done items are removed from the board after this period. You can still find them in Archive.':
      'Los elementos completados se quitan del tablero después de este período. Aún puedes encontrarlos en Archivo.',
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
        error: translate(language, message.slice(prefix.length)),
      });
  }
  return translate(language, message);
}

export { languageNames };
