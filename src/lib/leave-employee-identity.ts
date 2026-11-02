// Confirmed employee code changes. Keep explicit aliases so unrelated employees
// with similar code suffixes are never merged.
const employeeCodeGroups: readonly (readonly string[])[] = [
  ["OLS768633", "68633"],
  ["OLS768563", "68563"],
];

export function getLeaveEmployeeCodes(employeeId: string): string[] {
  const id = employeeId.trim();
  const group = employeeCodeGroups.find((codes) => codes.includes(id));
  return group ? [...group] : [id];
}

export function getLeaveEmployeeId(employeeId: string): string {
  return getLeaveEmployeeCodes(employeeId)[0];
}

export function getLeaveEmployeeNames(
  employees: readonly { id: string; first_name: string; last_name: string }[],
) {
  const names = new Map<string, string>();
  for (const employee of employees) {
    const id = getLeaveEmployeeId(employee.id);
    if (!names.has(id) || employee.id === id)
      names.set(id, `${employee.first_name} ${employee.last_name}`);
  }
  return names;
}
