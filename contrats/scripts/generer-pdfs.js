// Crée 10 diplômes fictifs dans fixtures/diplomes/
const fs = require("fs");
const path = require("path");
const dir = path.join(__dirname, "..", "..", "fixtures", "diplomes");
fs.mkdirSync(dir, { recursive: true });

function pdf(text) {
  const stream = `BT /F1 20 Tf 60 750 Td (${text}) Tj ET`;
  const objs = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  ];
  let out = "%PDF-1.4\n";
  const offsets = objs.map((o, i) => {
    const pos = out.length;
    out += `${i + 1} 0 obj\n${o}\nendobj\n`;
    return pos;
  });
  const xref = out.length;
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n`;
  out += offsets.map((p) => String(p).padStart(10, "0") + " 00000 n \n").join("");
  out += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return out;
}
for (let i = 1; i <= 10; i++) {
  const n = String(i).padStart(2, "0");
  fs.writeFileSync(path.join(dir, `diplome-${n}.pdf`), pdf(`Diplome fictif numero ${n}`));
}
console.log("10 PDF créés dans", dir);
