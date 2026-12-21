import { PlusIcon } from '../assets/Icons';
import { useItemStore } from '../stores/item';
import BaseButton from './base/BaseButton';
import PageHeading from './base/PageHeading';
import { useI18n } from '../i18n';
import { PAGE_TITLES } from '../constants/pages';

export default function WorkBoardHeader() {
  const openCreate = useItemStore((state) => state.openCreate);
  const { t } = useI18n();

  return (
    <PageHeading
      title={t(PAGE_TITLES.board)}
      description={t('Keep each level of work moving.')}
      action={
        <BaseButton type="button" variant="primary" onClick={() => openCreate()}>
          <PlusIcon />
          {t('New item')}
        </BaseButton>
      }
    />
  );
}
