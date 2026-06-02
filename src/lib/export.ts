import * as XLSX from "xlsx";
import jsPDF from "jspdf";
import { toPng } from "html-to-image";

export function exportToExcel(data: any[], filename: string) {
  const ws = XLSX.utils.json_to_sheet(data);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Data");
  XLSX.writeFile(wb, `${filename}.xlsx`);
}

export async function exportToPDF(elementId: HTMLElement | null, filename: string) {
  if (!elementId) return;
  try {
    // A small delay to ensure any layout shifts or "exporting" states apply
    await new Promise(resolve => setTimeout(resolve, 300));

    const dataUrl = await toPng(elementId, { 
      cacheBust: true, 
      pixelRatio: 2, 
      backgroundColor: "#f8fafc",
      filter: (node) => {
        // Exclude elements with 'print-hidden' class
        if (node instanceof HTMLElement && node.classList && node.classList.contains('print-hidden')) {
          return false;
        }
        return true;
      }
    });
    
    const pdf = new jsPDF("p", "mm", "a4");
    const pdfWidth = pdf.internal.pageSize.getWidth();
    const pdfHeight = pdf.internal.pageSize.getHeight();
    
    const imgProps = pdf.getImageProperties(dataUrl);
    const imgHeightInPdf = (imgProps.height * pdfWidth) / imgProps.width;
    
    let heightLeft = imgHeightInPdf;
    let position = 0;
    
    pdf.addImage(dataUrl, "PNG", 0, position, pdfWidth, imgHeightInPdf);
    heightLeft -= pdfHeight;
    
    while (heightLeft > 0) {
      position = position - pdfHeight;
      pdf.addPage();
      pdf.addImage(dataUrl, "PNG", 0, position, pdfWidth, imgHeightInPdf);
      heightLeft -= pdfHeight;
    }
    
    pdf.save(`${filename}.pdf`);
  } catch (e) {
    console.error("PDF export failed", e);
  }
}
