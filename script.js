const fs = require('fs');

let content = fs.readFileSync('src/app/actions/operations.ts', 'utf8');

// Replace export type UserRole = ...
content = content.replace(
  /export type UserRole = 'cliente' \| 'monitor' \| 'admin';/g,
  "import { UserRole, PRIMARY_CARRIER_ID } from '@/lib/tripConstants';"
);

// Replace role validation
content = content.replace(
  /role !== 'admin' && role !== 'monitor'/g,
  "role !== 'admin' && role !== 'administrativo'"
);

// For startTrip, add carrierId to the update object
content = content.replace(
  /estatus: 'En Tránsito',\s*cuentaEspejoUrl: trackingUrl,/g,
  "estatus: 'En Tránsito',\n      cuentaEspejoUrl: trackingUrl,\n      carrierId: PRIMARY_CARRIER_ID,"
);

// For reportarIncidente autor
content = content.replace(
  /let autor = role === 'admin' \? 'Admin' : 'Monitor C4';/g,
  "let autor = role === 'admin' ? 'Admin' : 'Administrativo';"
);

fs.writeFileSync('src/app/actions/operations.ts', content);

console.log('done operations.ts');

let sessionContent = fs.readFileSync('src/app/actions/session.ts', 'utf8');
sessionContent = sessionContent.replace(
  /role === 'monitor' \? '\/monitor'/g,
  "role === 'administrativo' ? '/monitor'"
);
fs.writeFileSync('src/app/actions/session.ts', sessionContent);

console.log('done session.ts');

