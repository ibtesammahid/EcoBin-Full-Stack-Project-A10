import type { ObjectId } from "mongodb";

export const roles = ["CUSTOMER", "OPERATOR", "ADMIN"] as const;
export const requestStatuses = [
  "REQUESTED", "APPROVED", "SCHEDULED", "COLLECTED", "AWAITING_PAYMENT",
  "PAID", "COMPLETED", "REJECTED", "CANCELLED",
] as const;
export const paymentStatuses = ["UNPAID", "PENDING", "PAID", "FAILED"] as const;
export const processingStatuses = ["PENDING", "PROCESSED"] as const;

export type Role = typeof roles[number];
export type RequestStatus = typeof requestStatuses[number];
export type PaymentStatus = typeof paymentStatuses[number];
export type ProcessingStatus = typeof processingStatuses[number];

// Store the exact public Better Auth user.id (or verified JWT sub) on every business record.
export type UserId = string;

interface Timestamps {
  createdAt: Date;
  updatedAt: Date;
}

export interface Category extends Timestamps {
  name: string;
  description: string;
  image: string;
  examples: string[];
  pricePerKg: number;
  isActive: boolean;
}

export interface Area extends Timestamps {
  name: string;
  city: string;
  description: string;
  isActive: boolean;
}

export interface RecyclingCenter extends Timestamps {
  name: string;
  address: string;
  isActive: boolean;
}

export interface CustomerSnapshot {
  customerId: UserId;
  customerName: string;
  customerPhone: string;
}

export interface AreaSnapshot {
  areaId: ObjectId;
  areaName: string;
  areaCity?: string;
}

export interface CategorySnapshot {
  categoryId: ObjectId;
  categoryName: string;
  pricePerKg: number;
}

export interface RequestItem extends CategorySnapshot {
  estimatedWeight: number;
  actualWeight?: number;
  description?: string;
  image?: string;
  processingStatus: ProcessingStatus;
  recycling?: {
    recyclableWeight: number;
    nonRecyclableWeight: number;
    recyclingCenterId?: ObjectId;
    recyclingCenterName?: string;
    notes?: string;
    processedAt: Date;
  };
}

export interface RequestPickup extends AreaSnapshot {
  address: string;
  preferredDate: string;
  preferredTimeSlot: string;
  instructions?: string;
}

export interface RequestSchedule {
  confirmedDate: string;
  timeSlot: string;
  confirmedAt?: Date;
}

export interface RequestCollection {
  proofImage?: string;
  notes?: string;
  collectedAt: Date;
}

export interface StatusChange {
  status: RequestStatus;
  changedBy: UserId;
  changedAt: Date;
  action?: string;
  operatorId?: UserId;
  previousOperatorId?: UserId;
  reason?: string;
}

export interface CollectionRequest extends Timestamps, CustomerSnapshot {
  requestNumber: string;
  operatorId?: UserId;
  items: RequestItem[];
  pickup: RequestPickup;
  schedule?: RequestSchedule;
  collection?: RequestCollection;
  estimatedFee: number;
  finalFee?: number;
  status: RequestStatus;
  paymentStatus: PaymentStatus;
  rejectionReason?: string;
  cancellationReason?: string;
  verifiedTransactionId?: string;
  approvedAt?: Date;
  rejectedAt?: Date;
  cancelledAt?: Date;
  paidAt?: Date;
  completedAt?: Date;
  statusHistory: StatusChange[];
}

export interface Payment extends Timestamps {
  requestId: ObjectId;
  customerId: UserId;
  transactionId: string;
  gatewayTransactionId?: string;
  checkoutSessionId?: string;
  requestNumber?: string;
  amountMinor?: number;
  checkoutOrigin?: string;
  checkedAt?: Date;
  amount: number;
  currency: string;
  paymentMethod?: string;
  status: PaymentStatus;
  gatewayOutcome?: string;
  paidAt?: Date;
}

export interface Notification extends Timestamps {
  userId: UserId;
  title: string;
  message: string;
  requestId: ObjectId;
  isRead: boolean;
}
