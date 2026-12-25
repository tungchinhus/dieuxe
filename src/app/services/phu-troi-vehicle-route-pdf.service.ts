import { Injectable } from '@angular/core';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';
import { Registration } from '../models/registration.model';
import { PhuTroiVehicleRouteSortService } from './phu-troi-vehicle-route-sort.service';
import { PhuTroiVehiclePackingService } from './phu-troi-vehicle-packing.service';
import { buildOvertimeBlocks, formatOvertimeDate } from './phu-troi-overtime-blocks';
import type { OvertimeSheetBlock } from './phu-troi-excel-layout';
import { buildOvertimePageHtml } from './phu-troi-pdf-layout';
import {
  Employee,
  FinalAssignment,
  PhuTroiVehicleRouteAssignmentService,
  RouteDefinition,
  VehicleConfig,
} from './phu-troi-vehicle-route-assignment.service';

/** Snapshot từ dialog phân công — tách biệt interface, không import từ PdfExportService. */
export interface PhuTroiDialogAssignment {
  routeCode: string;
  routeName: string;
  assignedVehicle: {
    licensePlate: string;
    vehicleId?: string;
    vehicleType?: string;
  };
  assignedDriver: {
    driverName: string;
    phoneNumber: string;
  };
}

export interface PhuTroiRouteGroupRow {
  routeName: string;
  registrations: Registration[];
}

export interface PhuTroiVehicleRoutePdfParams {
  routeGroups: PhuTroiRouteGroupRow[];
  assignments: PhuTroiDialogAssignment[];
  selectedDate: Date;
}

export interface PhuTroiAutoAssignmentParams {
  employees: Employee[];
  vehicles: VehicleConfig[];
  routeDefinitions?: RouteDefinition[];
}

@Injectable({ providedIn: 'root' })
export class PhuTroiVehicleRoutePdfService {
  private readonly rowsPerPage = 32;

  constructor(
    private sortService: PhuTroiVehicleRouteSortService,
    private assignmentService: PhuTroiVehicleRouteAssignmentService,
    private packingService: PhuTroiVehiclePackingService
  ) {}

  /**
   * New flow helper:
   * Build route/vehicle assignments from raw employees + vehicle configs.
   * Caller can render this output directly to PDF sections.
   */
  buildAutoAssignments(params: PhuTroiAutoAssignmentParams): FinalAssignment[] {
    return this.assignmentService.assignOvertimeRoutes(
      params.employees,
      params.vehicles,
      params.routeDefinitions
    );
  }

  async exportVehicleRouteOrderedPdf(params: PhuTroiVehicleRoutePdfParams): Promise<void> {
    const { routeGroups, assignments, selectedDate } = params;
    const blocks = buildOvertimeBlocks(routeGroups, assignments, this.packingService, this.sortService);
    if (blocks.length === 0) {
      alert('Không có dữ liệu nhân viên để xuất PDF.');
      return;
    }

    const d = selectedDate;
    const fn = `PHIEU_PT_LO_TRINH_XE_${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}.pdf`;
    await this.exportBlocksPdf(blocks, selectedDate, fn);
  }

  /** In các khối xe đã xếp sẵn ra PDF; title để trống thì dùng tiêu đề phiếu phụ trội. */
  async exportBlocksPdf(blocks: OvertimeSheetBlock[], selectedDate: Date, fileName: string, title?: string): Promise<void> {
    const pdf = new jsPDF('p', 'mm', 'a4');
    pdf.setProperties({
      title: title || 'Phiếu báo làm thêm giờ — sắp theo lộ trình xe',
      subject: 'Phụ trời — thứ tự trạm dọc đường',
      author: 'Thibidi System',
      creator: 'Thibidi System',
    });

    const dateText = formatOvertimeDate(selectedDate);
    let pageCount = 0;
    for (const block of blocks) {
      // Mỗi xe bắt đầu một trang mới; danh sách dài thì sang trang tiếp theo.
      for (let start = 0; start < block.rows.length; start += this.rowsPerPage) {
        const isFirstPage = pageCount++ === 0;
        if (!isFirstPage) pdf.addPage();
        const pageRows = block.rows.slice(start, start + this.rowsPerPage);
        const html = buildOvertimePageHtml(isFirstPage ? dateText : null, block, pageRows, start + 1, title);
        await this.htmlFragmentToPdfPage(pdf, html);
      }
    }

    pdf.save(fileName);
  }

  private async htmlFragmentToPdfPage(pdf: jsPDF, htmlContent: string): Promise<void> {
    const tempDiv = document.createElement('div');
    tempDiv.innerHTML = htmlContent;
    tempDiv.style.position = 'absolute';
    tempDiv.style.left = '-9999px';
    tempDiv.style.top = '0';
    tempDiv.style.width = '210mm';
    tempDiv.style.fontSize = '12px';
    document.body.appendChild(tempDiv);
    try {
      const canvas = await html2canvas(tempDiv, {
        scale: 2,
        useCORS: true,
        allowTaint: true,
        width: 794,
        height: 1123,
      });
      const imgData = canvas.toDataURL('image/png');
      // Nén ảnh trang, không nén thì mỗi trang nặng khoảng 10 MB.
      pdf.addImage(imgData, 'PNG', 0, 0, 210, 297, undefined, 'FAST');
    } finally {
      document.body.removeChild(tempDiv);
    }
  }
}
