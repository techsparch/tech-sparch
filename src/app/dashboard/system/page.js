"use client";

import { useEffect, useState } from "react";
import { Users, ShieldCheck, UserPlus, Briefcase } from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton"; // Added Skeleton import

import CreateAccountDialog from "@/component/dashboard/system/CreateAccountDialog";
import { toast } from "sonner";
import { useRouter } from "next/navigation";

// Moved outside the component to prevent unnecessary recreations on every render
function formatDate(isoString) {
  if (!isoString) return "";

  const date = new Date(isoString);

  return date.toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

export default function SystemDashboardPage() {
  const [users, setUsers] = useState([]);
  const [totalUsers, setTotalUsers] = useState(0);
  const [roleCounts, setRoleCounts] = useState([]);
  const [open, setOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [activeUser, setIsActiveUser] = useState(0);

  // Added loading state

  const router = useRouter();
  const fetchData = async () => {
    setIsLoading(true); // Start loading
    try {
      const response = await fetch("/api/system/getuser", {
        method: "GET",
        headers: { "Content-Type": "application/json" },
      });

      const data = await response.json();

      if (!response.ok) {
        toast.error(data.message || "Failed to fetch users");
        return;
      }

      setUsers(data.data); // latest users
      setTotalUsers(data.totalUsers);
      setRoleCounts(data.roleCounts);
      setIsActiveUser(data.activeClients);
    } catch (error) {
      console.error(error);
      toast.error("Something went wrong");
    } finally {
      setIsLoading(false);
    }
  };
  const roles = ["ca", "client"];

  const handleAccountCreated = () => {
    // Refresh the dashboard's own data
    refetch();

    // Wipe the cached staff list so the Staff page fetches fresh data!
    // NOTE: Make sure "staff" matches the exact queryKey used in your useGetStaffForAccountManager hook.
    queryClient.invalidateQueries({ queryKey: ["staff"] });
  };

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchData();
  }, []);

  const getRoleCount = (role) =>
    roleCounts.find((r) => r._id === role)?.count ?? 0;

  const pushManagerTab = () => {
    router.push("/dashboard/system/account-manager");
  };
  const pushClientTab = () => {
    router.push("/dashboard/system/clients");
  };

  return (
    <div className="p-6 space-y-6 bg-light/50 min-h-screen">
      {/* HEADER */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-dark">
          System Dashboard
        </h1>
        <p className="text-sm text-dark capitalize">
          Manage CA firm accounts, roles and access control
        </p>
      </div>

      {/* STATS */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-md text-dark tracking-tight ">
                Total Accounts
              </p>
              {isLoading ? (
                <Skeleton className="h-8 w-16 mt-1" />
              ) : (
                <p className="text-2xl font-bold">{totalUsers}</p>
              )}
            </div>
            <Users className="h-6 w-6 text-blue-600" />
          </CardContent>
        </Card>

        <Card onClick={pushClientTab}>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-md text-dark tracking-tight">Active Users</p>
              {isLoading ? (
                <Skeleton className="h-8 w-16 mt-1" />
              ) : (
                <p className="text-2xl font-bold">{activeUser}</p>
              )}
            </div>
            <ShieldCheck className="h-6 w-6 text-green-600" />
          </CardContent>
        </Card>

        <Card onClick={pushManagerTab}>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-md text-dark tracking-tight">CA Accounts</p>
              {isLoading ? (
                <Skeleton className="h-8 w-16 mt-1" />
              ) : (
                <p className="text-2xl font-bold">{getRoleCount("ca")}</p>
              )}
            </div>
            <UserPlus className="h-6 w-6 text-orange-500" />
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-md text-dark tracking-tight">
                Client Accounts
              </p>
              {isLoading ? (
                <Skeleton className="h-8 w-16 mt-1" />
              ) : (
                <p className="text-2xl font-bold">{getRoleCount("client")}</p>
              )}
            </div>
            <Briefcase className="h-6 w-6 text-purple-600" />
          </CardContent>
        </Card>
      </div>

      {/* ACTIVE ACCOUNTS TABLE */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle className="capitalize">Active Accounts</CardTitle>
            <p className="text-md tracking-tight text-dark capitalize">
              Staff, CA and Client accounts
            </p>
          </div>
          <Button
            className="bg-dark text-light tracking-tight capitalize"
            onClick={() => setOpen(true)}
          >
            + Create Account
          </Button>
        </CardHeader>

        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="capitalize">Name</TableHead>
                <TableHead className="capitalize">Role</TableHead>
                <TableHead className="capitalize">Status</TableHead>
                <TableHead className="capitalize">Created At</TableHead>
              </TableRow>
            </TableHeader>

            <TableBody>
              {isLoading ? (
                Array.from({ length: 5 }).map((_, idx) => (
                  <TableRow key={idx}>
                    <TableCell>
                      <Skeleton className="h-5 w-[150px]" />
                    </TableCell>
                    <TableCell>
                      <Skeleton className="h-5 w-[60px] rounded-full" />
                    </TableCell>
                    <TableCell>
                      <Skeleton className="h-5 w-[60px] rounded-full" />
                    </TableCell>
                    <TableCell>
                      <Skeleton className="h-5 w-[120px] rounded-full" />
                    </TableCell>
                  </TableRow>
                ))
              ) : users.length > 0 ? (
                users.map((u) => (
                  <TableRow key={u._id || u.id}>
                    <TableCell className="font-medium">
                      {u.name
                        ?.toLowerCase()
                        .replace(/\b\w/g, (char) => char.toUpperCase())}
                    </TableCell>
                    <TableCell>
                      <Badge variant="secondary" className="capitalize">
                        {u.role}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Badge className="bg-green-100 text-green-700 hover:bg-green-100 capitalize">
                        {u.status ?? "active"}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Badge variant="secondary">
                        {formatDate(u.createdAt)}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell
                    colSpan={4}
                    className="h-24 text-center text-slate-500"
                  >
                    No accounts found.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <CreateAccountDialog
        open={open}
        setOpen={setOpen}
        onSuccess={fetchData}
        roles={roles}
      />
    </div>
  );
}
