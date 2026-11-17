// Define comprehensive types for the API interactions

export interface LoginRequest {
  email?: string;
  password?: string;
}

export interface RegisterCustomerRequest {
  email?: string;
  password?: string;
  fullName?: string;
  phone?: string;
}

export interface RegisterPartnerRequest {
  email?: string;
  password?: string;
  fullName?: string;
  phone?: string;
}

export interface ChangePasswordRequest {
  currentPassword?: string;
  newPassword?: string;
  confirmPassword?: string;
}

export interface AuthResponse {
  token: string;
  user: {
    id: number;
    email: string;
    role: string;
    fullName: string;
    avatar?: string;
  };
}

export interface Room {
  id: number;
  propertyId: number;
  name: string;
  roomCode: string;
  roomType?: string;
  capacity: number;
  bedCount?: number;
  basePrice: number;
  area?: number;
  description?: string;
  status?: string;
  isApproved?: boolean;
  createdAt?: string;
  updatedAt?: string;
  
  // Extended Fields from Join
  mainImageUrl?: string;
  imageUrls?: string[];
  propertyLocation?: string;
  fullAddress?: string;
  propertyName?: string;
  propertyDescription?: string;
  rating?: number;
  amenities?: Amenity[];
  latitude?: number | null;
  longitude?: number | null;
  /** Giá đêm thứ Sáu, thứ Bảy; không có = như giá cơ bản */
  weekendPrice?: number | null;
  /** Lý do admin từ chối duyệt */
  rejectReason?: string | null;
  propertyReviewCount?: number | null;
  /** "14:00" */
  checkInTime?: string;
  checkOutTime?: string;
}

/** Tiện ích phòng (bảng tien_ich). `icon` là khoá ngắn như "wifi", "ac"; xem lib/amenities.ts */
export interface Amenity {
  id: number;
  name: string;
  group?: string;
  icon?: string;
}

export interface CreateRoomRequest {
  name: string;
  roomCode: string;
  roomType?: string;
  description?: string;
  basePrice: number;
  capacity: number;
  bedCount?: number;
  area?: number;
  propertyId: number;
  imageUrls?: string[];
  amenityIds?: number[];
  /** Giá đêm thứ Sáu, thứ Bảy; 0 = bỏ */
  weekendPrice?: number | null;
}

export interface UserProfile {
  id: number;
  fullName: string;
  email: string;
  phone?: string;
  cccd?: string;
  address?: string;
  avatar?: string;
  status: string;
  role: string;
  lastActive?: string | null;
  createdAt: string;
}

export interface UpdateProfileRequest {
  fullName: string;
  phone?: string;
  cccd?: string;
  address?: string;
  avatar?: string;
}

export interface UpdateRoomRequest extends Partial<CreateRoomRequest> {
  status?: string;
}

export interface Booking {
  id: number;
  roomId: number;
  roomName: string;
  roomCode: string;
  userId: number;
  userName: string;
  checkIn: string;
  checkOut: string;
  nights: number;
  guestCount?: number;
  pricePerNight: number;
  cleaningFee?: number;
  serviceFee?: number;
  tax?: number;
  totalPrice: number;
  deposit?: number;
  status: BookingStatus;
  /** Ghi chú khách để lại khi đặt phòng */
  note?: string;
  roomImage?: string;
  userAvatar?: string;
  userPhone?: string;
  userEmail?: string;
  createdAt?: string;
  updatedAt?: string;
  /** Tiền chủ nhà nhận khi khách trả phòng (tổng trừ phí dịch vụ) */
  partnerEarning?: number;
  /** Đơn chờ thanh toán: quá thời điểm này đơn tự huỷ */
  paymentDeadline?: string | null;
  propertyId?: number;
  propertyName?: string;
  propertyAddress?: string;
  latitude?: number | null;
  longitude?: number | null;
  /** Giờ nhận / trả phòng của cơ sở, "14:00" */
  checkInTime?: string;
  checkOutTime?: string;
  hostName?: string;
  /** Chỉ có khi đơn đã xác nhận hoặc đang lưu trú */
  hostPhone?: string;
  reviewId?: number | null;
  reviewStars?: number | null;
}

/** Trạng thái đơn do backend trả về (đã chuẩn hoá về chữ thường). */
export type BookingStatus = 'pending' | 'confirmed' | 'checked_in' | 'completed' | 'cancelled';

export interface RoomAvailabilityResponse {
  unavailableRoomIds: number[];
}

export interface CreateBookingRequest {
  roomId: number;
  checkIn: string;
  checkOut: string;
  guestCount?: number;
  note?: string;
  isDeposit?: boolean;
}

export interface RevenueResponse {
  totalRevenue: number;
}

export interface OccupancyRateResponse {
  percentage: number;
  totalRooms: number;
  bookedRooms: number;
}

export interface TopBookedRoomDto {
  roomId: number;
  roomName: string;
  bookingCount: number;
}

export interface FinanceTransactionDto {
  id: number;
  roomName: string;
  customerName: string;
  amount: number;
  date: string;
  status: string;
}

export interface BusinessFinanceSummary {
  /** Doanh thu từ đơn đã hoàn tất */
  totalEarnings: number;
  /** Đơn đã xác nhận / đang lưu trú, sẽ cộng khi hoàn tất */
  upcomingEarnings?: number;
  pendingPayouts: number;
  availableBalance: number;
  recentTransactions: FinanceTransactionDto[];
}

export interface AdminFinanceSummary {
  totalRevenue: number;
  totalPayouts: number;
  /** Phí dịch vụ StayMaster thu từ các đơn đã hoàn tất */
  platformFees?: number;
  totalBookings: number;
  totalUsers: number;
  totalProperties: number;
  systemTransactions: FinanceTransactionDto[];
}

export interface Payout {
  id: number;
  partnerId: number;
  businessName?: string;
  amount: number;
  bankName: string;
  accountNumber: string;
  accountHolder: string;
  status: string;
  proofImageUrl?: string;
  transactionId?: string;
  adminNote?: string;
  createdAt: string;
  updatedAt?: string;
  paidAt?: string;
}

export interface CreatePayoutRequest {
  amount: number;
  bankName: string;
  accountNumber: string;
  accountHolder: string;
}

export interface ProcessPayoutRequest {
  status: 'paid' | 'rejected';
  adminNote?: string;
  transactionId?: string;
  proofImageUrl?: string;
}

export interface PartnerStats {
  totalRevenue: number;
  occupancyRate: number;
  activeBookingsCount: number;
  totalRooms: number;
  averageRating?: number | null;
  totalReviews?: number;
}

export interface RoomRecommendationDto {
  roomId: number;
  roomName: string;
  averageRating: number;
  bookingCount: number;
  distanceKm?: number | null;
  score: number;
  /** Lý do ngắn, ví dụ "Cách bạn 3 km" */
  reason: string;
}

export interface MonthlyRevenue {
  /** "yyyy-MM" */
  month: string;
  revenue: number;
  bookings: number;
}

export interface PropertyRevenue {
  propertyId: number;
  propertyName: string;
  city?: string;
  revenue: number;
  bookings: number;
}

export interface RevenueReport {
  totalRevenue: number;
  totalBookings: number;
  completedBookings: number;
  cancelledBookings: number;
  averageBookingValue: number;
  monthly: MonthlyRevenue[];
  topProperties: PropertyRevenue[];
}

// ── AI chatbot & hòm thư ─────────────────────────────────

export interface ChatTurn {
  role: "user" | "assistant";
  content: string;
}

export interface ChatRoomCard {
  id: number;
  name: string;
  city?: string;
  price: number;
  rating?: number | null;
}

export interface ChatReply {
  reply: string;
  rooms: ChatRoomCard[];
  intent: "answer" | "forward_partner" | "forward_admin";
  forwarded: boolean;
  needsLogin: boolean;
  /** AI không trả lời được; đây là câu trả lời thay thế */
  fallback: boolean;
  /** Cuộc trò chuyện vừa mở với chủ nhà / hỗ trợ (khi forwarded) */
  conversationId?: number | null;
  conversationWith?: "host" | "support" | null;
}

export interface InboxMessage {
  id: number;
  sender: "customer" | "host" | "support";
  content: string;
  createdAt: string;
}

export interface InboxQuestion {
  id: number;
  customerName: string;
  /** Tên cơ sở (hoặc "Hỗ trợ StayMaster") trả lời khách */
  hostName?: string | null;
  roomId?: number | null;
  roomName?: string | null;
  question: string;
  answer?: string | null;
  source: "chatbot" | "direct";
  /** open = đang chờ chủ nhà/hỗ trợ; answered = tin cuối là của chủ nhà/hỗ trợ */
  status: "open" | "answered";
  target: "partner" | "admin";
  createdAt: string;
  answeredAt?: string | null;
  lastMessageAt?: string | null;
  messages: InboxMessage[];
}

export interface OccupancyRate {
  roomId: number;
  roomCode: string;
  roomName: string;
  occupancyRate: number;
  totalDays: number;
  occupiedDays: number;
}

export interface PartnerProfile {
  id: number;
  userId: number;
  partnerCode?: string;
  businessName?: string;
  businessType?: string;
  address?: string;
  description?: string;
  status?: string;
  walletBalance?: number;
}

export interface UpdatePartnerProfileRequest {
  businessName: string;
  businessType: string;
  address: string;
  description: string;
}

export interface BankAccount {
  id: number;
  bankName: string;
  accountNumber: string;
  accountHolder: string;
  isPrimary: boolean;
}

export type SaveBankAccountRequest = Omit<BankAccount, "id"> & { id?: number };

// ── Nhật ký thao tác (admin) ─────────────────────────────

export interface AuditLogEntry {
  id: number;
  createdAt?: string | null;
  userId?: number | null;
  userName?: string | null;
  userEmail?: string | null;
  action: string;
  tableName?: string | null;
  entityKey?: string | null;
  oldData?: string | null;
  newData?: string | null;
}

export interface AuditLogPage {
  total: number;
  page: number;
  pageSize: number;
  actions: string[];
  items: AuditLogEntry[];
}


// ── Đợt 1: báo giá, đánh giá, thông báo, cấu hình, công cụ chủ nhà / admin ──

export interface PriceQuote {
  nights: number;
  weekendNights: number;
  basePrice: number;
  weekendPrice?: number | null;
  subtotal: number;
  serviceFeeRate: number;
  serviceFee: number;
  taxRate: number;
  tax: number;
  total: number;
  paymentHoldMinutes: number;
}

/** Khoảng ngày phòng đã kín: [from, to) theo đêm; kind = booked | blocked */
export interface BookedRange {
  from: string;
  to: string;
  kind: "booked" | "blocked";
}

export interface Review {
  id: number;
  roomId: number;
  roomName: string;
  propertyName: string;
  city?: string;
  userId: number;
  userName: string;
  userAvatar?: string;
  stars: number;
  comment?: string;
  createdAt?: string;
  bookingId?: number;
  nights?: number;
  /** Chủ nhà trả lời công khai */
  reply?: string;
  replyAt?: string;
  isHidden: boolean;
  hiddenReason?: string;
}

export interface RoomReviews {
  roomId: number;
  average?: number | null;
  count: number;
  /** distribution[0] = số đánh giá 1 sao ... distribution[4] = 5 sao */
  distribution: number[];
  propertyAverage?: number | null;
  propertyCount: number;
  page: number;
  pageSize: number;
  items: Review[];
}

export interface PagedReviews {
  total: number;
  page: number;
  pageSize: number;
  items: Review[];
}

export interface AppNotification {
  id: number;
  title: string;
  content?: string;
  /** booking | inbox | payout | room | review | system */
  type?: string;
  /** Đường dẫn trong app; "chat:<id>" = mở cuộc trò chuyện trong khung chat */
  link?: string;
  isRead: boolean;
  createdAt?: string;
}

export interface NotificationList {
  unread: number;
  items: AppNotification[];
}

export interface PublicSettings {
  serviceFeeRate: number;
  taxRate: number;
  paymentHoldMinutes: number;
  supportEmail: string;
  supportPhone: string;
  /** Server có gửi email không (có SMTP). Không có thì mọi thông báo nằm trong chuông thông báo. */
  emailEnabled?: boolean;
}

export interface AdminSettings {
  serviceFeePercent: number;
  taxPercent: number;
  paymentHoldMinutes: number;
  supportEmail: string;
  supportPhone: string;
}

export interface AdminTodo {
  pendingRooms: number;
  pendingPayouts: number;
  pendingPayoutAmount: number;
  waitingSupport: number;
  suspiciousLogins: { account: string; attempts: number }[];
  refundsToCheck: number;
  lowReviewsThisWeek: number;
}

export interface AdminBookingPage {
  total: number;
  page: number;
  pageSize: number;
  counts: Record<string, number>;
  totalValue: number;
  items: Booking[];
}

export interface PartnerRevenueReport {
  from: string;
  totalEarning: number;
  totalGuestPaid: number;
  totalPlatformFee: number;
  totalBookings: number;
  cancelledBookings: number;
  averageNightly: number;
  monthly: { month: string; earning: number; bookings: number; nights: number; occupancy: number }[];
  byRoom: { roomId: number; roomName: string; earning: number; bookings: number; nights: number }[];
}

export interface CalendarBooking {
  id: number;
  checkIn: string;
  checkOut: string;
  status: BookingStatus;
  guestName: string;
  guestCount: number;
}

export interface CalendarBlock {
  id: number;
  from: string;
  to: string;
  reason?: string;
}

export interface PartnerCalendar {
  from: string;
  days: number;
  rooms: {
    id: number;
    name: string;
    roomCode: string;
    status?: string;
    isApproved?: boolean;
    basePrice: number;
    weekendPrice?: number | null;
    bookings: CalendarBooking[];
    blocks: CalendarBlock[];
  }[];
}
