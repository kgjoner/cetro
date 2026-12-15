import { PlusIcon } from "../assets/Icons";
import { useItemStore } from "../stores/item";
import BaseButton from "./base/BaseButton";

export default function WorkBoardHeader() {
  const openCreate = useItemStore((state) => state.openCreate);

  return (
    <header className="page-heading">
      <div>
        <h1>Work board</h1>
        <p>Keep each level of work moving.</p>
      </div>

      <BaseButton
        type="button"
        variant="primary"
        onClick={openCreate}
      >
        <PlusIcon /> <span>New item</span>
      </BaseButton>
    </header>
  );
}
