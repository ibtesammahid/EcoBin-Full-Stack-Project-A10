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

export interface RequestItem {
  categoryId: ObjectId;
  categoryName: string;
  pricePerKg: number;
  estimatedWeight: number;
  actualWeight?: number;
  description?: string;
  image?: string;
  processingStatus: ProcessingStatus;
  recycling?: {
    recyclableWeight: number;
    nonRecyclableWeight: number;
    recyclingCenterId: ObjectId;
    notes?: string;
    processedAt: Date;
  };
}

export interface CollectionRequest extends Timestamps {
  requestNumber: string;
  customerId: UserId;
  customerName: string;
  customerPhone: string;
  operatorId?: UserId;
  items: RequestItem[];
  pickup: {
    address: string;
    areaId: ObjectId;
    areaName: string;
    preferredDate: string;
    preferredTimeSlot: string;
    instructions?: string;
  };
  schedule?: { confirmedDate: string; timeSlot: string };
  collection?: { proofImage?: string; notes?: string; collectedAt: Date };
  estimatedFee: number;
  finalFee?: number;
  status: RequestStatus;
  paymentStatus: PaymentStatus;
  rejectionReason?: string;
  statusHistory: { status: RequestStatus; changedBy: UserId; changedAt: Date }[];
}

export interface Payment extends Timestamps {
  requestId: ObjectId;
  customerId: UserId;
  transactionId: string;
  gatewayTransactionId?: string;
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
