import mongoose, { Schema, type Model } from "mongoose";

export interface ILoginAttempt {
  key: string;
  count: number;
  expiresAt: Date;
}

const LoginAttemptSchema = new Schema<ILoginAttempt>({
  key: { type: String, required: true, unique: true },
  count: { type: Number, required: true, min: 0 },
  expiresAt: { type: Date, required: true, expires: 0 },
}, { versionKey: false });

const LoginAttempt: Model<ILoginAttempt> = mongoose.models.LoginAttempt || mongoose.model<ILoginAttempt>("LoginAttempt", LoginAttemptSchema);
export default LoginAttempt;
