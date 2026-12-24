import mongoose, { Schema, Model } from "mongoose";

export interface IUser {
  name: string;
  username: string;
  password: string;
  role: "owner" | "supervisor";
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const UserSchema = new Schema<IUser>({
  name: { type: String, required: true, trim: true },
  username: { type: String, required: true, unique: true, lowercase: true, trim: true },
  password: { type: String, required: true, select: false },
  role: { type: String, enum: ["owner", "supervisor"], required: true },
  isActive: { type: Boolean, default: true },
}, { timestamps: true });

const User: Model<IUser> = mongoose.models.User || mongoose.model<IUser>("User", UserSchema);
export default User;
