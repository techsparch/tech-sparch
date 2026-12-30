import mongoose from "mongoose";
import { NextResponse } from "next/server";
import { connectDB } from "@/lib/dbconnection/db";
import DocumentModel from "@/model/doc/doc.model";
import UserModel from "@/model/user/user.model";

import { getServerSession } from "next-auth";
import { authOptions } from "@/app/api/auth/[...nextauth]/option";
import CategoryModel from "@/model/category/category.model";

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export async function GET(request, { params }) {
  try {
    const session = await getServerSession(authOptions);

    if (!session || !session.user) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    if (session.user.role !== "system") {
      return NextResponse.json({ message: "Forbidden" }, { status: 403 });
    }

    const { id } = await params;

    if (!id || !mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json(
        { success: false, message: "Invalid client ID" },
        { status: 400 },
      );
    }

    const searchParams = request.nextUrl.searchParams;

    let limit = parseInt(searchParams.get("limit") || "20", 10);
    let page = parseInt(searchParams.get("page") || "1", 10);

    if (isNaN(limit) || limit < 1) limit = 20;
    if (isNaN(page) || page < 1) page = 1;

    const skip = (page - 1) * limit;

    await connectDB();

    // Fetch the user object
    const user = await UserModel.findById(id).select("isActive").lean();

    if (!user) {
      return NextResponse.json(
        { success: false, message: "User not found" },
        { status: 404 },
      );
    }

    // Check if user is explicitly deactivated
    if (user.isActive === false) {
      return NextResponse.json(
        {
          message: "Account De-Activated or User Not Found",
          deActivationStatus: 100,
          categories: [],
        },
        { status: 200 },
      );
    }

    const [categories, totalCategories] = await Promise.all([
      CategoryModel.find({ clientId: id })
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      CategoryModel.countDocuments({ clientId: id }),
    ]);

    let categoriesWithCount = categories;
    if (categories.length > 0) {
      const categoryIds = categories.map((cat) => cat._id);
      const docCounts = await DocumentModel.aggregate([
        {
          $match: {
            clientId: new mongoose.Types.ObjectId(id),
            categoryId: { $in: categoryIds },
          },
        },
        {
          $group: {
            _id: "$categoryId",
            count: { $sum: 1 },
          },
        },
      ]);

      const countMap = new Map(
        docCounts.map((item) => [item._id.toString(), item.count]),
      );

      categoriesWithCount = categories.map((cat) => ({
        ...cat,
        count: countMap.get(cat._id.toString()) || 0,
      }));
    }

    return NextResponse.json(
      {
        success: true,
        categories: categoriesWithCount,
        pagination: {
          total: totalCategories,
          currentPage: page,
          totalPages: Math.ceil(totalCategories / limit),
          limit: limit,
        },
      },
      { status: 200 },
    );
  } catch (error) {
    return NextResponse.json(
      { success: false, message: "Internal Server Error" },
      { status: 500 },
    );
  }
}
export async function POST(request, { params }) {
  try {
    // 1. Fail fast: Check authentication BEFORE DB connection and JSON parsing
    const session = await getServerSession(authOptions);

    if (!session || !session.user) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    if (session.user.role !== "system") {
      return NextResponse.json({ message: "Forbidden" }, { status: 403 });
    }

    let body;
    try {
      body = await request.json();
    } catch (parseError) {
      return NextResponse.json(
        { message: "Invalid JSON payload." },
        { status: 400 },
      );
    }

    const { categoryName } = body;
    const { id: clientId } = await params;

    // 3. Security: Derive `createdBy` from the verified session, NOT the client payload
    const createdBy = session.user.id || session.user.email;

    // 4. Validate input
    if (
      !clientId ||
      !mongoose.Types.ObjectId.isValid(clientId) ||
      typeof categoryName !== "string" ||
      !categoryName.trim()
    ) {
      return NextResponse.json(
        { message: "Valid Client ID and Category Name are required." },
        { status: 400 },
      );
    }

    const trimmedCategoryName = categoryName.trim();

    // 5. Connect to DB only after validation passes
    await connectDB();

    const clientExists = await UserModel.exists({ _id: clientId });
    if (!clientExists) {
      return NextResponse.json(
        { message: "Client not found." },
        { status: 404 },
      );
    }

    // 6. Check for existing category (Case-insensitive is recommended to prevent "Books" and "books")
    const existingCategory = await CategoryModel.findOne({
      clientId,
      categoryName: {
        $regex: new RegExp(`^${escapeRegex(trimmedCategoryName)}$`, "i"),
      },
    });

    if (existingCategory) {
      return NextResponse.json(
        { message: "Category already exists." },
        { status: 409 },
      );
    }

    // 7. Create category
    const createCategory = await CategoryModel.create({
      clientId,
      categoryName: trimmedCategoryName,
      createdBy,
    });

    return NextResponse.json(
      {
        message: "Category created successfully.",
        category: {
          ...createCategory.toObject(),
          count: 0,
        },
      },
      { status: 201 },
    );
  } catch (error) {
    console.error("Error creating category:", error);

    if (error?.code === 11000) {
      return NextResponse.json(
        { message: "Category already exists." },
        { status: 409 },
      );
    }

    return NextResponse.json(
      { message: "Internal Server Error" },
      { status: 500 },
    );
  }
}
