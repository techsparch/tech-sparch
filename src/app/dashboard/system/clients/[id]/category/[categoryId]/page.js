"use client";

import { ShieldX, LockKeyhole } from "lucide-react";

export default function CategoryPage() {
  return (
    <div className="flex min-h-[70vh] items-center justify-center px-4">
      <div className="w-full max-w-md text-center">
        <div className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-red-50">
          <LockKeyhole className="h-10 w-10 text-red-500" />
        </div>

        <h1 className="text-2xl font-bold tracking-tight text-gray-900">
          Access Denied
        </h1>

        <p className="mt-3 text-sm leading-6 text-gray-500">
          You don&apos;t have permission to access these documents.
          Please contact your administrator if you believe this is a mistake.
        </p>

        <div className="mt-6 rounded-lg border border-red-100 bg-red-50 px-4 py-3">
          <div className="flex items-center justify-center gap-2 text-sm font-medium text-red-600">
            <ShieldX className="h-4 w-4" />
            Document access restricted
          </div>
        </div>
      </div>
    </div>
  );
}