export interface RosterRow { email: string; name: string; student_code: string; role: 'student' | 'instructor' }
export function parseRosterCsv(source: string): RosterRow[] {
  if (source.length > 200_000) throw new Error('CSV must be smaller than 200 KB');
  const records: string[][] = [];
  let row: string[] = [], cell = '', quoted = false;
  const input = source.replace(/^\uFEFF/, '');
  for (let i = 0; i <= input.length; i++) {
    const ch = input[i];
    if (ch === '"') {
      if (quoted && input[i + 1] === '"') { cell += '"'; i++; }
      else if (quoted || cell.length === 0) quoted = !quoted;
      else throw new Error('Unexpected quote in CSV');
    } else if (!quoted && (ch === ',' || ch === '\n' || ch === '\r' || ch === undefined)) {
      row.push(cell.trim()); cell = '';
      if (ch !== ',') { if (row.some(Boolean)) records.push(row); row = []; if (ch === '\r' && input[i + 1] === '\n') i++; }
    } else if (ch !== undefined) cell += ch;
  }
  if (quoted) throw new Error('Unclosed quoted CSV field');
  const header = records.shift()?.map(value => value.toLowerCase()) ?? [];
  if (!['email', 'name', 'student_code'].every(value => header.includes(value))) throw new Error('Required CSV headers: email,name,student_code; role is optional');
  if (!records.length || records.length > 200) throw new Error('Import 1 to 200 rows');
  const seen = new Set<string>();
  return records.map((values, index) => {
    if (values.length !== header.length) throw new Error(`Row ${index + 2}: incorrect column count`);
    const read = (key: string) => values[header.indexOf(key)] ?? '';
    const email = read('email').toLowerCase(), role = read('role') || 'student';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || seen.has(email)) throw new Error(`Row ${index + 2}: invalid or duplicated email`);
    if (!['student', 'instructor'].includes(role)) throw new Error(`Row ${index + 2}: role must be student or instructor`);
    if (role === 'student' && (!read('name') || !read('student_code'))) throw new Error(`Row ${index + 2}: learner name and student code required`);
    seen.add(email);
    return { email, name: read('name'), student_code: read('student_code'), role: role as RosterRow['role'] };
  });
}
