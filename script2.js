const fs = require('fs');

const replaceInFile = (file, replacer) => {
  let content = fs.readFileSync(file, 'utf8');
  content = replacer(content);
  fs.writeFileSync(file, content);
  console.log(`done ${file}`);
}

replaceInFile('src/app/admin/layout.tsx', c => c.replace(/role === 'monitor'/g, "role === 'administrativo'"));
replaceInFile('src/app/monitor/layout.tsx', c => c.replace(/role === 'monitor'/g, "role === 'administrativo'"));
replaceInFile('src/app/dashboard/layout.tsx', c => c.replace(/role === 'monitor'/g, "role === 'administrativo'"));

replaceInFile('src/app/monitor/page.tsx', c => {
  let res = c;
  // Update role check for auth
  res = res.replace(/role === 'monitor'/g, "role === 'administrativo'");
  // Visual renames
  res = res.replace(/Monitor C4/g, "Centro de Despacho");
  // Update hardcoded 'monitor' argument in handleSaveChanges and handleStartTrip and others
  res = res.replace(/'monitor'/g, "'administrativo'");
  return res;
});

replaceInFile('src/app/admin/page.tsx', c => {
  let res = c;
  res = res.replace(/Consola C4/g, "Centro de Despacho");
  return res;
});

