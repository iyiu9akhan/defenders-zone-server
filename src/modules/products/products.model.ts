import mongoose, { Schema, type InferSchemaType } from 'mongoose';

const productSchema = new Schema({
  name: { type: String, required: true, trim: true },
  price: { type: Number, required: true, min: 0 },
  image: { type: String, required: true, trim: true },
  category: { type: String, required: true, trim: true },
  createdAt: { type: Date, default: Date.now },
});

export type ProductDocument = InferSchemaType<typeof productSchema>;

// Reuse existing model across hot reloads and serverless invocations
export const ProductModel =
  mongoose.models.Product ?? mongoose.model('Product', productSchema);
