type EmployeeHeaderProps = {
  branchName: string;
};

export function EmployeeHeader({ branchName }: EmployeeHeaderProps) {
  return (
    <header className="fixed inset-x-0 top-0 z-30 h-16 border-b border-slate-200 bg-white lg:left-64">
      <div className="flex h-full items-center px-6 lg:px-8">
        <p className="text-lg font-semibold text-blue-700">{branchName}</p>
      </div>
    </header>
  );
}
