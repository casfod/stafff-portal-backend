import mongoose, { Schema, Document } from 'mongoose';
import { toJsonTransform } from './shared/toJson';
import { generateDraftCode } from '../utils/generateDocNumber';
import { commentSchema } from './shared/comment.schema';

export interface IPOItemGroup {
  description?: string;
  itemName?: string;
  frequency: number;
  quantity: number;
  unit: string;
  unitCost: number;
  total: number;
}

export interface IPOComment {
  _id: mongoose.Types.ObjectId;
  user: mongoose.Types.ObjectId;
  text: string;
}

export interface IPurchaseOrder extends Document {
  rfqTitle: string;
  rfqCode: string;
  poCode: string;
  itemGroups: IPOItemGroup[];
  copiedTo: mongoose.Types.ObjectId[];    // Vendor refs
  selectedVendor?: mongoose.Types.ObjectId;
  deliveryDate: string;
  poDate: string;
  casfodAddressId: string;
  totalAmount: number;
  vat: number;
  pdfUrl: string;
  cloudinaryId: string;
  createdBy: mongoose.Types.ObjectId;
  status: 'draft' | 'pending' | 'approved' | 'rejected';
  isFromRfq: boolean;
  comments: IPOComment[];
  approvedBy?: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const poItemGroupSchema = new Schema<IPOItemGroup>(
  {
    description: { type: String, trim: true },
    itemName:    { type: String, trim: true },
    frequency:   { type: Number, required: true },
    quantity:    { type: Number, required: true },
    unit:        { type: String, default: '' },
    unitCost:    { type: Number, required: true },
    total:       { type: Number, required: true },
  },
);

const purchaseOrderSchema = new Schema<IPurchaseOrder>(
  {
    rfqTitle:        { type: String, default: 'Purchase Order' },
    rfqCode:         { type: String, default: '', sparse: true },
    poCode:          { type: String, default: '', unique: true },
    itemGroups:      [poItemGroupSchema],
    copiedTo:        [{ type: Schema.Types.ObjectId, ref: 'Vendor' }],
    selectedVendor:  { type: Schema.Types.ObjectId, ref: 'Vendor' },
    deliveryDate:    { type: String, default: '' },
    poDate:          { type: String, default: '' },
    casfodAddressId: { type: String, default: '' },
    totalAmount:     { type: Number, default: 0 },
    vat:             { type: Number, default: 0 },
    pdfUrl:          { type: String, default: '' },
    cloudinaryId:    { type: String, default: '' },
    createdBy:       { type: Schema.Types.ObjectId, ref: 'User', required: true },
    status: {
      type: String,
      enum: ['draft', 'pending', 'approved', 'rejected'],
      default: 'draft',
    },
    isFromRfq: { type: Boolean, default: true },
    comments: [commentSchema],
    approvedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true },
);

// ─── Doc number generation ────────────────────────────────────────────────────
purchaseOrderSchema.pre('save', async function (next) {
  if (this.isModified('status') && this.status === 'pending' && !this.poCode) {
      try {
        // this.poCode = await generateDocNumber({ modelName: 'PurchaseOrder', prefix: 'PO-CASFOD' });
        
        let currentCount = 0;

        const lastDocument = await mongoose.model('PurchaseOrder').findOne({
          status: { $ne: 'draft' },
          poCode: { $not: /PO-DRAFT/ },
        })
        .sort({ createdAt: -1 });

        if (lastDocument) {
          const serialMatch = lastDocument.poCode.match(/(\d+)$/);
          currentCount = serialMatch ? parseInt(serialMatch[1], 10) : 0;
        }

        const serial = (currentCount + 1).toString().padStart(3, '0');
        this.poCode = `PO-CASFOD${serial}`;
        next();
      } catch (err) {
        return next(err as Error);
      }
  } else if (this.status === 'draft' && !this.poCode) {
    this.poCode = generateDraftCode('PO');
  }
  next();
});

purchaseOrderSchema.set('toJSON', toJsonTransform());

export const PurchaseOrder = mongoose.model<IPurchaseOrder>(
  'PurchaseOrder',
  purchaseOrderSchema,
);
