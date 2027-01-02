/** Printable tenant information form for police verification (the owner prints or saves it as PDF and files it). */
export interface PoliceFormTenant {
  fullName?: string; gender?: string; phone?: string; email?: string; nationality?: string; occupation?: string;
  workplace?: string; address?: string; idProofType?: string; idProofNumber?: string; vehicleNumber?: string;
  emergencyContactName?: string; emergencyContactRelation?: string; emergencyContact?: string;
  roomNumber?: string | number; checkInDate?: string | Date | null;
}

export interface PoliceFormHostel { hostelName?: string; address?: string; }

const esc = (v: unknown): string => String(v ?? '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Aadhaar numbers are printed masked; other ID numbers as entered. */
export function printableIdNumber(type: string | undefined, num: string | undefined): string {
  if (type !== 'AADHAR' || !num) return num || '';
  const digits = num.replace(/\D/g, '');
  return `XXXX XXXX ${digits.slice(-4)}`;
}

/** Details the police form needs that this tenant's record does not have. */
export function missingDetails(t: PoliceFormTenant): string[] {
  const needed: [string, unknown][] = [
    ['gender', t.gender], ['nationality', t.nationality], ['permanent address', t.address],
    ['ID proof', t.idProofType], ['ID number', t.idProofNumber], ['emergency contact', t.emergencyContact]
  ];
  return needed.filter(([, value]) => !String(value ?? '').trim()).map(([label]) => label);
}

export function policeFormHtml(t: PoliceFormTenant, hostel: PoliceFormHostel): string {
  const date = t.checkInDate ? new Date(t.checkInDate).toLocaleDateString('en-IN') : '';
  const rows: [string, unknown][] = [
    ['Name of hostel / PG', hostel.hostelName], ['Hostel address', hostel.address],
    ['Tenant name', t.fullName], ['Gender', t.gender], ['Nationality', t.nationality], ['Mobile', t.phone],
    ['Email', t.email], ['Permanent address', t.address], ['Occupation', t.occupation],
    ['Workplace / college', t.workplace], ['ID proof', t.idProofType?.replace(/_/g, ' ')],
    ['ID number', printableIdNumber(t.idProofType, t.idProofNumber)], ['Vehicle number', t.vehicleNumber],
    ['Emergency contact', [t.emergencyContactName, t.emergencyContactRelation, t.emergencyContact].filter(Boolean).join(', ')],
    ['Room number', t.roomNumber], ['Date of joining', date]
  ];
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Tenant verification - ${esc(t.fullName)}</title><style>
body{font:13px Arial,sans-serif;margin:32px;color:#000}h1{font-size:18px;text-align:center}
table{width:100%;border-collapse:collapse}td{border:1px solid #555;padding:7px 9px;vertical-align:top}td:first-child{width:32%;font-weight:bold}
.photo{float:right;width:110px;height:135px;border:1px solid #555;text-align:center;line-height:135px;margin:0 0 12px 12px}
.sign{display:flex;justify-content:space-between;margin-top:64px}</style></head><body>
<div class="photo">Photo</div><h1>Tenant information for police verification</h1>
<p>To the Station House Officer,<br>______________________ Police Station</p><div style="clear:both"></div>
<table>${rows.map(([label, value]) => `<tr><td>${esc(label)}</td><td>${esc(value)}</td></tr>`).join('')}</table>
<p>I declare that the above details are correct to the best of my knowledge.${t.idProofType ? ' A copy of the ID proof is attached.' : ''}</p>
<div class="sign"><span>Signature of tenant</span><span>Signature of owner / manager</span></div></body></html>`;
}

/** Opens the browser's print dialog ("Save as PDF") for the form, without leaving the screen. */
export function printHtml(html: string): void {
  const frame = document.createElement('iframe');
  frame.style.cssText = 'position:fixed;width:0;height:0;border:0';
  frame.onload = () => {
    const win = frame.contentWindow;
    if (!win) return;
    win.onafterprint = () => frame.remove();
    win.print();
  };
  frame.srcdoc = html;
  document.body.appendChild(frame);
}
