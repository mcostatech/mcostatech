import { ActionForm } from "../../../../../components/admin/action-form";
import { CustomerFields } from "../../../../../components/admin/record-fields";
import { createCustomer } from "../../actions";

export default function NewCustomer() {
  return (
    <>
      <h1>Novo cliente</h1>
      <ActionForm action={createCustomer} label="Cadastrar cliente"><CustomerFields /></ActionForm>
    </>
  );
}
