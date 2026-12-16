import { PlusIcon } from "../assets/Icons";
import { useItemStore } from "../stores/item";
import BaseButton from "./base/BaseButton";
import PageHeading from './base/PageHeading';

export default function WorkBoardHeader() {
  const openCreate = useItemStore((state) => state.openCreate);

  return (
    <PageHeading
      title="Work board"
      description="Keep each level of work moving."
      action={
        <BaseButton type="button" variant="primary" onClick={openCreate}>
          <PlusIcon /> <span>New item</span>
        </BaseButton>
      }
    />
  );
}
