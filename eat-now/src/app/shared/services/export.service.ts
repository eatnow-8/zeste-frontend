import { Injectable } from '@angular/core';
import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

export interface ExportColumn {
  header: string;
  key: string;
}

@Injectable({
  providedIn: 'root'
})
export class ExportService {

  /**
   * Export data to CSV file.
   */
  exportCsv(data: Record<string, any>[], columns: ExportColumn[], fileName: string): void {
    const headers = columns.map(c => c.header);
    const rows = data.map(row => columns.map(c => {
      const val = row[c.key];
      return val == null ? '' : String(val);
    }));

    const csvContent = [headers, ...rows]
      .map(r => r.map(cell => `"${cell.replace(/"/g, '""')}"`).join(','))
      .join('\r\n');

    this.triggerDownload(csvContent, `${fileName}.csv`, 'text/csv;charset=utf-8;');
  }

  /**
   * Export data to Excel (.xlsx) file using SheetJS.
   */
  exportExcel(data: Record<string, any>[], columns: ExportColumn[], fileName: string): void {
    const sheetData = data.map(row => {
      const out: Record<string, any> = {};
      columns.forEach(c => { out[c.header] = row[c.key] ?? ''; });
      return out;
    });

    const worksheet = XLSX.utils.json_to_sheet(sheetData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Sheet1');
    XLSX.writeFile(workbook, `${fileName}.xlsx`);
  }

  /**
   * Export data to PDF using jsPDF + autoTable.
   */
  exportPdf(
    data: Record<string, any>[],
    columns: ExportColumn[],
    fileName: string,
    title?: string
  ): void {
    const doc = new jsPDF({ orientation: 'landscape' });

    if (title) {
      doc.setFontSize(14);
      doc.text(title, 14, 15);
    }

    const headers = columns.map(c => c.header);
    const rows = data.map(row => columns.map(c => {
      const val = row[c.key];
      return val == null ? '' : String(val);
    }));

    autoTable(doc, {
      head: [headers],
      body: rows,
      startY: title ? 22 : 10,
      styles: { fontSize: 9, cellPadding: 3 },
      headStyles: { fillColor: [41, 128, 185], textColor: 255, fontStyle: 'bold' },
      alternateRowStyles: { fillColor: [245, 245, 245] }
    });

    doc.save(`${fileName}.pdf`);
  }

  private triggerDownload(content: string, fileName: string, mimeType: string): void {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    a.click();
    URL.revokeObjectURL(url);
  }
}
