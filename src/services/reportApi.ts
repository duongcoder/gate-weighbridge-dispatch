import { api, API_BASE_URL } from './api';
import type { TripTimelineStep, WarehouseScanLog } from '../types';

export interface ReportFilter {
  tuNgay?: string; // YYYY-MM-DD
  denNgay?: string; // YYYY-MM-DD
  nghiepVu?: string; // 'Tất cả' | 'Cân nhập' | 'Cân xuất' | 'Nội bộ' | 'Cân dịch vụ'
  search?: string;
  khachHang?: string;
  hangHoa?: string;
  bienSoXe?: string;
  pageIndex?: number;
  pageSize?: number;
}

export interface WeighingReportItem {
  soPhieu: string;
  ngayGioCan: string;
  bienSoXe: string;
  laiXe: string;
  driverName?: string | null;
  driverPhone?: string | null;
  khachHang: string;
  buyer?: string | null;
  seller?: string | null;
  hangHoa: string;
  nghiepVu: string;
  khoiLuongGross: number;
  khoiLuongTare: number;
  khoiLuongNet: number;
  nguoiCan: string;
  trangThai: string;
  // Thông tin ảnh chụp lượt cân
  hasImage?: boolean;
  hasImages?: boolean;
  tableWeighingImageId?: string | null;
  dateTime1?: string | null;
  dateTime2?: string | null;
  images?: WeighingImageItem[];
  // Tiến trình 5 bước & kiểm soát điểm kiểm soát (từ dbo.Weighing + dbo.InOut + dbo.SetInput)
  commandDepot?: string | null;
  steps?: TripTimelineStep[];
  warehouseScanLogs?: WarehouseScanLog[];
}

export interface WeighingImageItem {
  key: string;
  label: string;
  path: string;
  round?: 1 | 2;
  roundTime?: string | null;
  url?: string;
}

export interface WeighingImageResponse {
  soHD: string;
  hasImage: boolean;
  hasImages?: boolean;
  tableWeighingImageId?: string | null;
  dateTime1?: string | null;
  dateTime2?: string | null;
  images: WeighingImageItem[];
}

export interface ReportSummary {
  tongLuotCan: number;
  tongSanLuongNet: number;
  tongNhapNet: number;
  tongXuatNet: number;
  totalCount: number;
  items: WeighingReportItem[];
}

// Realistic local fallback data in kg for uninterrupted offline demo / development
const FALLBACK_WEIGHINGS: WeighingReportItem[] = [
  {
    soPhieu: 'PC-20261009-24',
    ngayGioCan: '2026-10-09T09:10:00',
    bienSoXe: '15C-334.88',
    laiXe: 'Đặng Quốc Bảo',
    khachHang: 'Kết Cấu Thép Đại Dũng',
    hangHoa: 'Thép hình H200x200',
    nghiepVu: 'Xuất hàng',
    khoiLuongGross: 45200,
    khoiLuongTare: 13900,
    khoiLuongNet: 31300,
    nguoiCan: 'Trần Văn Mạnh',
    trangThai: 'Hoàn tất',
  },
  {
    soPhieu: 'PC-20261009-23',
    ngayGioCan: '2026-10-09T08:20:00',
    bienSoXe: '29H-123.45',
    laiXe: 'Nguyễn Văn Hùng',
    khachHang: 'Công ty Bê Tông Vĩnh Tuy',
    hangHoa: 'Xi măng rời PCB40',
    nghiepVu: 'Nhập hàng',
    khoiLuongGross: 49300,
    khoiLuongTare: 14500,
    khoiLuongNet: 34800,
    nguoiCan: 'Trần Văn Mạnh',
    trangThai: 'Hoàn tất',
  },
  {
    soPhieu: 'PC-20261008-22',
    ngayGioCan: '2026-10-08T11:20:00',
    bienSoXe: '90C-112.34',
    laiXe: 'Đỗ Minh Quân',
    khachHang: 'Nhà Máy Bê Tông Minh Đức',
    hangHoa: 'Phụ gia khoáng hoạt tính',
    nghiepVu: 'Nhập hàng',
    khoiLuongGross: 40500,
    khoiLuongTare: 12400,
    khoiLuongNet: 28100,
    nguoiCan: 'Trần Văn Mạnh',
    trangThai: 'Hoàn tất',
  },
  {
    soPhieu: 'PC-20261007-21',
    ngayGioCan: '2026-10-07T09:00:00',
    bienSoXe: '29C-556.78',
    laiXe: 'Hoàng Văn Quyết',
    khachHang: 'Logistics Tân Cảng',
    hangHoa: 'Cân dịch vụ thương mại',
    nghiepVu: 'Cân dịch vụ',
    khoiLuongGross: 31200,
    khoiLuongTare: 10600,
    khoiLuongNet: 20600,
    nguoiCan: 'Lê Thị Mai',
    trangThai: 'Hoàn tất',
  },
  {
    soPhieu: 'PC-20261006-20',
    ngayGioCan: '2026-10-06T15:15:00',
    bienSoXe: '88C-234.56',
    laiXe: 'Vũ Hải Nam',
    khachHang: 'Xi Măng Bỉm Sơn',
    hangHoa: 'Clinker đặc khối tiêu chuẩn',
    nghiepVu: 'Nội bộ',
    khoiLuongGross: 48000,
    khoiLuongTare: 14050,
    khoiLuongNet: 33950,
    nguoiCan: 'Trần Văn Mạnh',
    trangThai: 'Hoàn tất',
  },
  {
    soPhieu: 'PC-20261005-19',
    ngayGioCan: '2026-10-05T14:30:00',
    bienSoXe: '30E-771.22',
    laiXe: 'Bùi Đình Trọng',
    khachHang: 'Công ty Xây Dựng Delta',
    hangHoa: 'Đá dăm 1x2 bê tông',
    nghiepVu: 'Xuất hàng',
    khoiLuongGross: 37100,
    khoiLuongTare: 11250,
    khoiLuongNet: 25850,
    nguoiCan: 'Trần Văn Mạnh',
    trangThai: 'Hoàn tất',
  },
  {
    soPhieu: 'PC-20261004-18',
    ngayGioCan: '2026-10-04T13:45:00',
    bienSoXe: '15C-334.88',
    laiXe: 'Đặng Quốc Bảo',
    khachHang: 'Đại Lý Sắt Thép An Phát',
    hangHoa: 'Thép cuộn D10 mạ kẽm',
    nghiepVu: 'Xuất hàng',
    khoiLuongGross: 43800,
    khoiLuongTare: 13850,
    khoiLuongNet: 29950,
    nguoiCan: 'Lê Thị Mai',
    trangThai: 'Hoàn tất',
  },
  {
    soPhieu: 'PC-20261003-17',
    ngayGioCan: '2026-10-03T10:55:00',
    bienSoXe: '14C-455.90',
    laiXe: 'Phạm Tuấn Anh',
    khachHang: 'Xi Măng Bút Sơn',
    hangHoa: 'Than cám 4A tuyển chọn',
    nghiepVu: 'Nhập hàng',
    khoiLuongGross: 53000,
    khoiLuongTare: 15250,
    khoiLuongNet: 37750,
    nguoiCan: 'Trần Văn Mạnh',
    trangThai: 'Hoàn tất',
  },
  {
    soPhieu: 'PC-20261002-16',
    ngayGioCan: '2026-10-02T09:40:00',
    bienSoXe: '29C-982.11',
    laiXe: 'Nguyễn Hữu Thắng',
    khachHang: 'Tập đoàn Sun Group',
    hangHoa: 'Cát vàng san lấp',
    nghiepVu: 'Nhập hàng',
    khoiLuongGross: 39100,
    khoiLuongTare: 12150,
    khoiLuongNet: 26950,
    nguoiCan: 'Lê Thị Mai',
    trangThai: 'Hoàn tất',
  },
  {
    soPhieu: 'PC-20261001-15',
    ngayGioCan: '2026-10-01T08:30:00',
    bienSoXe: '29H-123.45',
    laiXe: 'Nguyễn Văn Hùng',
    khachHang: 'Bê Tông Chèm',
    hangHoa: 'Xi măng rời PCB40',
    nghiepVu: 'Nhập hàng',
    khoiLuongGross: 48900,
    khoiLuongTare: 14520,
    khoiLuongNet: 34380,
    nguoiCan: 'Trần Văn Mạnh',
    trangThai: 'Hoàn tất',
  },
  {
    soPhieu: 'PC-20260930-14',
    ngayGioCan: '2026-09-30T16:10:00',
    bienSoXe: '88C-234.56',
    laiXe: 'Vũ Hải Nam',
    khachHang: 'Xi Măng Phúc Sơn',
    hangHoa: 'Clinker đặc khối tiêu chuẩn',
    nghiepVu: 'Nội bộ',
    khoiLuongGross: 47300,
    khoiLuongTare: 14100,
    khoiLuongNet: 33200,
    nguoiCan: 'Trần Văn Mạnh',
    trangThai: 'Hoàn tất',
  },
  {
    soPhieu: 'PC-20260928-13',
    ngayGioCan: '2026-09-28T11:40:00',
    bienSoXe: '30E-771.22',
    laiXe: 'Bùi Đình Trọng',
    khachHang: 'Công ty Giao Thông Đô Thị',
    hangHoa: 'Đá mi bụi sàng lọc',
    nghiepVu: 'Xuất hàng',
    khoiLuongGross: 36800,
    khoiLuongTare: 11300,
    khoiLuongNet: 25500,
    nguoiCan: 'Trần Văn Mạnh',
    trangThai: 'Hoàn tất',
  },
  {
    soPhieu: 'PC-20260925-12',
    ngayGioCan: '2026-09-25T14:50:00',
    bienSoXe: '15C-334.88',
    laiXe: 'Đặng Quốc Bảo',
    khachHang: 'Công nghiệp Tàu Thủy Bạch Đằng',
    hangHoa: 'Thép cây V75x75',
    nghiepVu: 'Xuất hàng',
    khoiLuongGross: 44500,
    khoiLuongTare: 13900,
    khoiLuongNet: 30600,
    nguoiCan: 'Lê Thị Mai',
    trangThai: 'Hoàn tất',
  },
  {
    soPhieu: 'PC-20260922-11',
    ngayGioCan: '2026-09-22T10:15:00',
    bienSoXe: '14C-455.90',
    laiXe: 'Phạm Tuấn Anh',
    khachHang: 'Nhà Máy Kính Nổi Viglacera',
    hangHoa: 'Than cục tuyển 3B',
    nghiepVu: 'Nhập hàng',
    khoiLuongGross: 51200,
    khoiLuongTare: 15100,
    khoiLuongNet: 36100,
    nguoiCan: 'Trần Văn Mạnh',
    trangThai: 'Hoàn tất',
  },
  {
    soPhieu: 'PC-20260920-10',
    ngayGioCan: '2026-09-20T13:25:00',
    bienSoXe: '29H-123.45',
    laiXe: 'Nguyễn Văn Hùng',
    khachHang: 'Bê Tông Tươi Việt Đức',
    hangHoa: 'Xi măng rời PCB40',
    nghiepVu: 'Nhập hàng',
    khoiLuongGross: 49100,
    khoiLuongTare: 14500,
    khoiLuongNet: 34600,
    nguoiCan: 'Lê Thị Mai',
    trangThai: 'Hoàn tất',
  },
  {
    soPhieu: 'PC-20260918-09',
    ngayGioCan: '2026-09-18T09:50:00',
    bienSoXe: '19C-667.89',
    laiXe: 'Ngô Văn Toàn',
    khachHang: 'Thép Pomina',
    hangHoa: 'Quặng sắt tinh chế',
    nghiepVu: 'Nhập hàng',
    khoiLuongGross: 55400,
    khoiLuongTare: 16200,
    khoiLuongNet: 39200,
    nguoiCan: 'Trần Văn Mạnh',
    trangThai: 'Hoàn tất',
  },
  {
    soPhieu: 'PC-20260915-08',
    ngayGioCan: '2026-09-15T16:00:00',
    bienSoXe: '29C-556.78',
    laiXe: 'Hoàng Văn Quyết',
    khachHang: 'Vận Tải Hoàng Long',
    hangHoa: 'Cân kiểm tra tải trọng',
    nghiepVu: 'Cân dịch vụ',
    khoiLuongGross: 28500,
    khoiLuongTare: 10500,
    khoiLuongNet: 18000,
    nguoiCan: 'Trần Văn Mạnh',
    trangThai: 'Hoàn tất',
  },
  {
    soPhieu: 'PC-20260912-07',
    ngayGioCan: '2026-09-12T08:10:00',
    bienSoXe: '90C-112.34',
    laiXe: 'Đỗ Minh Quân',
    khachHang: 'Nhà Máy Gạch Không Nung',
    hangHoa: 'Tro bay công nghiệp',
    nghiepVu: 'Nhập hàng',
    khoiLuongGross: 39500,
    khoiLuongTare: 12500,
    khoiLuongNet: 27000,
    nguoiCan: 'Lê Thị Mai',
    trangThai: 'Hoàn tất',
  },
  {
    soPhieu: 'PC-20260910-06',
    ngayGioCan: '2026-09-10T15:40:00',
    bienSoXe: '88C-234.56',
    laiXe: 'Vũ Hải Nam',
    khachHang: 'Xi Măng Hạ Long',
    hangHoa: 'Clinker đặc khối tiêu chuẩn',
    nghiepVu: 'Nội bộ',
    khoiLuongGross: 46800,
    khoiLuongTare: 14000,
    khoiLuongNet: 32800,
    nguoiCan: 'Trần Văn Mạnh',
    trangThai: 'Hoàn tất',
  },
  {
    soPhieu: 'PC-20260908-05',
    ngayGioCan: '2026-09-08T11:05:00',
    bienSoXe: '30E-771.22',
    laiXe: 'Bùi Đình Trọng',
    khachHang: 'Công ty Xây Dựng Số 1',
    hangHoa: 'Đá dăm 1x2 bê tông',
    nghiepVu: 'Xuất hàng',
    khoiLuongGross: 35600,
    khoiLuongTare: 11200,
    khoiLuongNet: 24400,
    nguoiCan: 'Trần Văn Mạnh',
    trangThai: 'Hoàn tất',
  },
  {
    soPhieu: 'PC-20260905-04',
    ngayGioCan: '2026-09-05T14:20:00',
    bienSoXe: '15C-334.88',
    laiXe: 'Đặng Quốc Bảo',
    khachHang: 'Công ty Cơ Khí Hải Phòng',
    hangHoa: 'Thép cuộn D10 mạ kẽm',
    nghiepVu: 'Xuất hàng',
    khoiLuongGross: 42150,
    khoiLuongTare: 13800,
    khoiLuongNet: 28350,
    nguoiCan: 'Lê Thị Mai',
    trangThai: 'Hoàn tất',
  },
  {
    soPhieu: 'PC-20260903-03',
    ngayGioCan: '2026-09-03T10:30:00',
    bienSoXe: '14C-455.90',
    laiXe: 'Phạm Tuấn Anh',
    khachHang: 'Nhiệt điện Phả Lại',
    hangHoa: 'Than cám 4A tuyển chọn',
    nghiepVu: 'Nhập hàng',
    khoiLuongGross: 52800,
    khoiLuongTare: 15300,
    khoiLuongNet: 37500,
    nguoiCan: 'Lê Thị Mai',
    trangThai: 'Hoàn tất',
  },
  {
    soPhieu: 'PC-20260902-02',
    ngayGioCan: '2026-09-02T09:15:00',
    bienSoXe: '29C-982.11',
    laiXe: 'Nguyễn Hữu Thắng',
    khachHang: 'Tập đoàn Vingroup',
    hangHoa: 'Cát vàng san lấp',
    nghiepVu: 'Nhập hàng',
    khoiLuongGross: 38200,
    khoiLuongTare: 12100,
    khoiLuongNet: 26100,
    nguoiCan: 'Trần Văn Mạnh',
    trangThai: 'Hoàn tất',
  },
  {
    soPhieu: 'PC-20260901-01',
    ngayGioCan: '2026-09-01T08:45:00',
    bienSoXe: '29H-123.45',
    laiXe: 'Nguyễn Văn Hùng',
    khachHang: 'Vicem Hoàng Thạch',
    hangHoa: 'Xi măng rời PCB40',
    nghiepVu: 'Nhập hàng',
    khoiLuongGross: 48600,
    khoiLuongTare: 14520,
    khoiLuongNet: 34080,
    nguoiCan: 'Trần Văn Mạnh',
    trangThai: 'Hoàn tất',
  },
];

export function mapWeighingReportItem(item: WeighingReportItem): WeighingReportItem {
  const rawDriver = (item.driverName ?? '').trim();
  const rawLaiXe = (item.laiXe ?? '').trim();
  const resolvedDriver =
    rawDriver || (rawLaiXe && rawLaiXe !== 'Tài xế vãng lai' ? rawLaiXe : '');

  return {
    ...item,
    driverName: resolvedDriver || null,
    driverPhone: item.driverPhone?.trim() || null,
    laiXe: resolvedDriver || 'Tài xế vãng lai',
  };
}

export const reportApi = {
  async getWeighingReport(filters: ReportFilter = {}): Promise<ReportSummary> {
    try {
      const response = await api.get<ReportSummary>('/reports/weighing', {
        params: {
          TuNgay: filters.tuNgay,
          DenNgay: filters.denNgay,
          FromDate: filters.tuNgay,
          ToDate: filters.denNgay,
          NghiepVu: filters.nghiepVu,
          TradeType: filters.nghiepVu,
          Search: filters.search,
          KhachHang: filters.khachHang,
          HangHoa: filters.hangHoa,
          BienSoXe: filters.bienSoXe,
          PageIndex: filters.pageIndex || 1,
          PageSize: filters.pageSize || 20,
        },
      });
      return {
        ...response.data,
        items: (response.data.items ?? []).map(mapWeighingReportItem),
      };
    } catch (error) {
      console.warn('Backend /reports/weighing API not reachable or unauthorized. Using realistic local data:', error);
      return filterLocalWeighings(filters);
    }
  },

  /**
   * Tải toàn bộ danh sách phiếu cân trong khoảng thời gian đã chọn (không bị giới hạn 20 dòng)
   * dùng cho các báo cáo tổng hợp theo Hàng hóa / Đối tác / Lệnh.
   */
  async getAllWeighingReport(filters: ReportFilter = {}): Promise<ReportSummary> {
    const batchSize = 10000;
    const first = await this.getWeighingReport({
      ...filters,
      pageIndex: 1,
      pageSize: batchSize,
    });

    if (first.items.length >= first.totalCount) {
      return first;
    }

    const collected = [...first.items];
    const totalPages = Math.ceil(first.totalCount / batchSize);
    for (let page = 2; page <= totalPages; page += 1) {
      const nextPage = await this.getWeighingReport({
        ...filters,
        pageIndex: page,
        pageSize: batchSize,
      });
      collected.push(...nextPage.items);
      if (nextPage.items.length < batchSize) break;
    }

    return {
      ...first,
      items: collected,
    };
  },

  async getWeighingImages(soHd: string): Promise<WeighingImageResponse> {
    const response = await api.get<WeighingImageResponse>(
      `/reports/weighing/${encodeURIComponent(soHd)}/images`,
    );
    return response.data;
  },
};

export function buildImageViewUrl(relativePath: string, apiUrl?: string): string {
  if (apiUrl) {
    if (/^https?:\/\//i.test(apiUrl)) return apiUrl;
    if (apiUrl.startsWith('/api/') && API_BASE_URL.endsWith('/api')) {
      return `${API_BASE_URL.slice(0, -4)}${apiUrl}`;
    }
    if (apiUrl.startsWith('/')) return apiUrl;
  }
  return `${API_BASE_URL}/weighings/image?path=${encodeURIComponent(relativePath)}`;
}

function filterLocalWeighings(filter: ReportFilter): ReportSummary {
  let list = [...FALLBACK_WEIGHINGS];

  if (filter.tuNgay) {
    const fromTime = new Date(filter.tuNgay).getTime();
    list = list.filter((item) => new Date(item.ngayGioCan).getTime() >= fromTime);
  }

  if (filter.denNgay) {
    const toTime = new Date(filter.denNgay).getTime() + 86400000;
    list = list.filter((item) => new Date(item.ngayGioCan).getTime() <= toTime);
  }

  if (filter.nghiepVu && filter.nghiepVu !== 'ALL' && filter.nghiepVu !== 'Tất cả') {
    const nv = filter.nghiepVu.toLowerCase();
    list = list.filter((item) => {
      const op = item.nghiepVu.toLowerCase();
      if (nv.includes('nhập') && op.includes('nhập')) return true;
      if (nv.includes('xuất') && op.includes('xuất')) return true;
      return op.includes(nv);
    });
  }

  if (filter.search) {
    const q = filter.search.toLowerCase().trim();
    const qPlate = q.replace(/[\s.-]/g, '');
    list = list.filter((item) => {
      const normPlate = item.bienSoXe.toLowerCase().replace(/[\s.-]/g, '');
      return (
        item.soPhieu.toLowerCase().includes(q) ||
        item.bienSoXe.toLowerCase().includes(q) ||
        normPlate.includes(qPlate) ||
        item.laiXe.toLowerCase().includes(q) ||
        item.khachHang.toLowerCase().includes(q) ||
        (item.buyer || '').toLowerCase().includes(q) ||
        (item.seller || '').toLowerCase().includes(q) ||
        item.hangHoa.toLowerCase().includes(q) ||
        item.nguoiCan.toLowerCase().includes(q)
      );
    });
  }

  if (filter.bienSoXe) {
    const q = filter.bienSoXe.toLowerCase().trim();
    list = list.filter((item) => item.bienSoXe.toLowerCase().includes(q));
  }

  if (filter.khachHang) {
    const q = filter.khachHang.toLowerCase().trim();
    list = list.filter((item) => item.khachHang.toLowerCase().includes(q));
  }

  if (filter.hangHoa) {
    const q = filter.hangHoa.toLowerCase().trim();
    list = list.filter((item) => item.hangHoa.toLowerCase().includes(q));
  }

  const tongLuotCan = list.length;
  const tongSanLuongNet = list.reduce((sum, item) => sum + item.khoiLuongNet, 0);
  const tongNhapNet = list
    .filter((item) => item.nghiepVu.toLowerCase().includes('nhập'))
    .reduce((sum, item) => sum + item.khoiLuongNet, 0);
  const tongXuatNet = list
    .filter((item) => item.nghiepVu.toLowerCase().includes('xuất'))
    .reduce((sum, item) => sum + item.khoiLuongNet, 0);

  const page = filter.pageIndex || 1;
  const pageSize = filter.pageSize || 20;
  const items = list
    .slice((page - 1) * pageSize, page * pageSize)
    .map((it) => mapWeighingReportItem({ ...it, buyer: it.buyer || it.khachHang }));

  return {
    tongLuotCan,
    tongSanLuongNet: Math.round(tongSanLuongNet * 100) / 100,
    tongNhapNet: Math.round(tongNhapNet * 100) / 100,
    tongXuatNet: Math.round(tongXuatNet * 100) / 100,
    totalCount: tongLuotCan,
    items,
  };
}
