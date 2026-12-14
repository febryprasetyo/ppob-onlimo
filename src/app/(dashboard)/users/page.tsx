"use client";

import { useEffect, useState } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Plus, Loader2, Users } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { PageHeader } from "@/components/layout/page-header";
import { StatusBadge } from "@/components/ui/status-badge";
import { EmptyState } from "@/components/ui/empty-state";
import { TablePagination, usePagination } from "@/components/ui/table-pagination";
import { useToast } from "@/components/ui/toast";

interface User {
  id: number;
  username: string;
  role: string;
  created_at: string;
}

export default function UsersPage() {
  const { toast } = useToast();
  const [users, setUsers] = useState<User[]>([]);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);

  const pagination = usePagination(users, 10);

  const fetchUsers = async () => {
    try {
      const res = await fetch("/api/users");
      if (res.ok) {
        const data = await res.json();
        setUsers(data);
      }
    } catch {
      toast({
        title: "Gagal Memuat Pengguna",
        description: "Tidak dapat mengambil daftar pengguna dari server.",
        variant: "error",
      });
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const handleAddUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const res = await fetch("/api/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });

      if (res.ok) {
        toast({
          title: "Pengguna Ditambahkan",
          description: `Akun ${username} berhasil didaftarkan.`,
          variant: "success",
        });
        setUsername("");
        setPassword("");
        setOpen(false);
        fetchUsers();
      } else {
        const data = await res.json();
        toast({
          title: "Gagal Menambah Pengguna",
          description: data.error || "Periksa kembali data yang dimasukkan.",
          variant: "error",
        });
      }
    } catch {
      toast({
        title: "Kesalahan Sistem",
        description: "Terjadi kesalahan saat menyimpan user.",
        variant: "error",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6 pb-8">
      <PageHeader
        title="User Management"
        description="Kelola akun operator dan hak akses admin sistem PPOB ONLIMO."
        actions={
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="h-4 w-4" aria-hidden="true" />
                Tambah User
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-md">
              <DialogHeader>
                <DialogTitle>Tambah User Baru</DialogTitle>
                <DialogDescription>
                  Daftarkan akun operator sistem baru.
                </DialogDescription>
              </DialogHeader>

              <form onSubmit={handleAddUser} className="space-y-4 pt-2">
                <div className="space-y-1.5">
                  <Label htmlFor="username">Username</Label>
                  <Input
                    id="username"
                    placeholder="Contoh: operator_pusat"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="password">Password</Label>
                  <Input
                    id="password"
                    type="password"
                    placeholder="Minimal 8 karakter"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                </div>
                <DialogFooter>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setOpen(false)}
                  >
                    Batal
                  </Button>
                  <Button type="submit" disabled={loading}>
                    {loading && (
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    )}
                    Simpan User
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        }
      />

      <Card className="overflow-hidden">
        <CardHeader className="border-b border-slate-100">
          <CardTitle>Daftar Pengguna Sistem</CardTitle>
          <CardDescription>
            Akun operator dan administrator yang memiliki akses login.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="pl-6">Username</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Tanggal Terdaftar</TableHead>
                  <TableHead className="text-right pr-6">Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {users.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={4} className="p-0">
                      <EmptyState
                        icon={Users}
                        title="Belum ada data pengguna"
                        description="Tambahkan pengguna baru menggunakan tombol di atas."
                      />
                    </TableCell>
                  </TableRow>
                ) : (
                  pagination.paginatedItems.map((user) => (
                    <TableRow key={user.id}>
                      <TableCell className="pl-6">
                        <div className="flex items-center gap-3">
                          <div className="flex h-8 w-8 items-center justify-center rounded-md bg-slate-100 border border-slate-200 text-xs font-bold text-slate-700 uppercase">
                            {user.username.charAt(0)}
                          </div>
                          <span className="font-semibold text-slate-900">
                            {user.username}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant="outline"
                          className={
                            user.role === "admin"
                              ? "bg-blue-50 text-blue-700 border-blue-200 capitalize"
                              : "bg-slate-50 text-slate-700 border-slate-200 capitalize"
                          }
                        >
                          {user.role}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs text-slate-500 tabular-nums">
                        {new Date(user.created_at).toLocaleString("id-ID", {
                          day: "2-digit",
                          month: "short",
                          year: "numeric",
                        })}
                      </TableCell>
                      <TableCell className="text-right pr-6">
                        <StatusBadge status="ACTIVE" label="Aktif" />
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
          <TablePagination
            currentPage={pagination.currentPage}
            totalPages={pagination.totalPages}
            totalItems={pagination.totalItems}
            pageSize={pagination.pageSize}
            onPageChange={pagination.setPage}
            onPageSizeChange={pagination.setPageSize}
            itemLabel="pengguna"
          />
        </CardContent>
      </Card>
    </div>
  );
}
