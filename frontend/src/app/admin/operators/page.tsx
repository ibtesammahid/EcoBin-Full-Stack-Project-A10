import { CreateOperatorForm } from "@/components/admin/create-operator-form";

export default function AdminOperatorsPage() {
  return <section className="mx-auto w-full max-w-7xl space-y-6">
    <header className="space-y-2">
      <p className="text-sm font-semibold uppercase tracking-wide text-primary">Admin workspace</p>
      <h1 className="text-page font-bold tracking-tight text-heading">Operators</h1>
      <p className="max-w-3xl leading-7">Create an operator account. The role and active status are assigned on the server.</p>
    </header>
    <div className="max-w-3xl rounded-2xl border bg-card p-5 shadow-sm sm:p-8">
      <h2 className="mb-6 text-xl font-semibold text-heading">Create operator</h2>
      <CreateOperatorForm />
    </div>
  </section>;
}
