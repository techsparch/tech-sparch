import { NextResponse } from "next/server";
import { connectDB } from "@/lib/dbconnection/db";
import UserModel from "@/model/user/user.model";
import bcrypt from "bcryptjs";
import crypto from "crypto";
import SubscriptionModel from "@/model/payment/subscription.model";
import { signAccessToken, signRefreshToken } from "@/helper/jwt/jwt";

const CHARACTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const DIGITS = "0123456789";
const MAX_GENERATION_RETRIES = 10;
const DEFAULT_ASSIGNED_CA_ID = "6a804c29adf0aa38239f4cba";

/**
 * Create numeric registration code
 * Example: 482910
 */
function createRegistrationCode(length = 6) {
  let code = "";
  for (let i = 0; i < length; i++) {
    code += DIGITS[crypto.randomInt(DIGITS.length)];
  }
  return code;
}

/**
 * Generate a unique numeric registration code with a retry limit
 */
async function generateUniqueRegistrationCode(length = 6) {
  for (let attempts = 0; attempts < MAX_GENERATION_RETRIES; attempts++) {
    const registrationId = createRegistrationCode(length);
    const exists = await UserModel.exists({ newRegId: registrationId });
    if (!exists) return registrationId;
  }
  throw new Error("Failed to generate a unique registration code.");
}

/**
 * Create login access code
 * Example: TS-AB34
 */
function createAccessCode(length = 4) {
  let code = "";
  for (let i = 0; i < length; i++) {
    code += CHARACTERS[crypto.randomInt(CHARACTERS.length)];
  }
  return `TS-${code}`;
}

/**
 * Generate unique login access code with a retry limit
 */
async function generateUniqueAccessCode(length = 4) {
  for (let attempts = 0; attempts < MAX_GENERATION_RETRIES; attempts++) {
    const accessCode = createAccessCode(length);
    const exists = await UserModel.exists({ accessCode });
    if (!exists) return accessCode;
  }
  throw new Error("Failed to generate a unique access code.");
}

export async function POST(req) {
  let body;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body" },
      { status: 400 }
    );
  }

  try {
    const name = typeof body?.name === "string" ? body.name.trim() : "";
    const mobile = typeof body?.mobile === "string" ? body.mobile.trim() : "";
    const password = typeof body?.password === "string" ? body.password : "";
    const email =
      typeof body?.email === "string" && body.email.trim()
        ? body.email.trim().toLowerCase()
        : undefined;
    const shopName =
      typeof body?.shopName === "string" ? body.shopName.trim() : undefined;

    if (!mobile || !password) {
      return NextResponse.json(
        { error: "All required fields must be filled" },
        { status: 400 }
      );
    }

    if (password.length < 6) {
      return NextResponse.json(
        { error: "Password must be at least 6 characters" },
        { status: 400 }
      );
    }

    await connectDB();

    const existingUser = await UserModel.exists({ mobile });
    if (existingUser) {
      return NextResponse.json(
        { error: "User already exists" },
        { status: 409 }
      );
    }

    const [hashedPassword, accessCode, registrationId] = await Promise.all([
      bcrypt.hash(password, 10),
      generateUniqueAccessCode(4),
      generateUniqueRegistrationCode(6),
    ]);

    const newUser = await UserModel.create({
      ...(name ? { name } : {}),
      mobile,
      password: hashedPassword,
      ...(email ? { email } : {}),
      role: "client",
      assignedCaId: DEFAULT_ASSIGNED_CA_ID,
      newRegId: registrationId,
      accessCode,
      ...(shopName ? { shopName } : {}),
    });

    const subscription = await SubscriptionModel.findOne({
      userId: newUser._id,
    }).lean();

    const accessToken = signAccessToken(newUser);
    const refreshToken = signRefreshToken(newUser);

    return NextResponse.json(
      {
        accessToken,
        refreshToken,
        user: {
          id: newUser._id,
          role: newUser.role,
          name: newUser.name,
          registrationId: newUser.newRegId,
          subscription: subscription?.serviceEnabled ?? false,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Register Error:", error);

    if (error?.code === 11000) {
      return NextResponse.json(
        { error: "Duplicate field detected (e.g., mobile number already in use)." },
        { status: 409 }
      );
    }

    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 }
    );
  }
}