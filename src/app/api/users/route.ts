import { NextRequest,NextResponse } from "next/server";
import { z } from "zod";
import bcrypt from "bcryptjs";
import connectDB from "@/server/db/mongodb";
import { apiRequireRole } from "@/server/permissions";
import User from "@/server/models/User";

const schema=z.object({name:z.string().trim().min(1).max(100),username:z.string().trim().min(3).max(50),password:z.string().min(12).max(128)});
export async function POST(request:NextRequest){
 const access=await apiRequireRole("owner");if(access.response)return access.response;
 const parsed=schema.safeParse(await request.json());if(!parsed.success)return NextResponse.json({message:"Please provide a valid name, username and password (minimum 12 characters)."}, {status:400});
 await connectDB();const d=parsed.data;
 const exists=await User.findOne({username:d.username.toLowerCase()});if(exists)return NextResponse.json({message:"Username already exists."},{status:409});
 const user=await User.create({name:d.name,username:d.username.toLowerCase(),password:await bcrypt.hash(d.password,12),role:"supervisor",isActive:true});
 return NextResponse.json({success:true,user:{id:user._id.toString(),name:user.name,username:user.username,role:user.role}},{status:201});
}
