// Доменные типы фронтенда. Соответствуют ответам REST API (/api/v1).
// Все денежные значения приходят с бэкенда в центах (целое число).

export type RoleName = 'GUEST' | 'CLIENT' | 'EXECUTOR' | 'ADMIN' | 'SUPERADMIN';

export type UserStatus = 'ACTIVE' | 'BLOCKED' | 'PENDING';

export interface User {
  id: string;
  email: string;
  name: string | null;
  avatarUrl: string | null;
  headline: string | null;
  bio: string | null;
  status: UserStatus;
  roles: RoleName[];
  ratingAvg: number;
  ratingCount: number;
  twoFactorEnabled: boolean;
  createdAt: string;
}

export type ServiceStatus = 'DRAFT' | 'PENDING_REVIEW' | 'ACTIVE' | 'REJECTED' | 'ARCHIVED';

export interface ServiceImage {
  id: string;
  url: string;
  position: number;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  parentId: string | null;
  children?: Category[];
}

export interface Service {
  id: string;
  slug: string;
  title: string;
  description: string;
  priceCents: number;
  deliveryDays: number;
  status: ServiceStatus;
  ratingAvg: number;
  ratingCount: number;
  category: Pick<Category, 'id' | 'name' | 'slug'>;
  executor: Pick<User, 'id' | 'name' | 'avatarUrl' | 'ratingAvg'>;
  images: ServiceImage[];
  createdAt: string;
}

export type OrderStatus =
  | 'PENDING_PAYMENT'
  | 'PAID'
  | 'IN_PROGRESS'
  | 'DELIVERED'
  | 'COMPLETED'
  | 'DISPUTED'
  | 'CANCELLED'
  | 'REFUNDED';

export interface Order {
  id: string;
  orderNumber: string;
  status: OrderStatus;
  amountCents: number;
  feeCents: number;
  payoutCents: number;
  service: Pick<Service, 'id' | 'title' | 'slug'>;
  client: Pick<User, 'id' | 'name'>;
  executor: Pick<User, 'id' | 'name'>;
  createdAt: string;
  deliveredAt: string | null;
  completedAt: string | null;
}

export interface Wallet {
  availableCents: number;
  pendingCents: number;
}

export type PayoutStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'PAID';

export interface Payout {
  id: string;
  amountCents: number;
  method: 'STRIPE' | 'PAYPAL' | 'BANK';
  status: PayoutStatus;
  createdAt: string;
  processedAt: string | null;
}

export interface Review {
  id: string;
  rating: number;
  comment: string | null;
  author: Pick<User, 'id' | 'name' | 'avatarUrl'>;
  createdAt: string;
}

export interface ChatMessage {
  id: string;
  chatId: string;
  senderId: string;
  body: string;
  createdAt: string;
}

export interface Chat {
  id: string;
  orderId: string | null;
  participants: Pick<User, 'id' | 'name' | 'avatarUrl'>[];
  lastMessage: ChatMessage | null;
  updatedAt: string;
}

export interface Notification {
  id: string;
  type: string;
  title: string;
  body: string | null;
  isRead: boolean;
  createdAt: string;
}

export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  pages: number;
}

export interface AuthTokens {
  accessToken: string;
}
