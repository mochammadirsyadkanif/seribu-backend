import jwt from "jsonwebtoken";

export function requireSuperAdmin(req, res, next) {
  const auth = req.headers["authorization"];
  if (!auth || !auth.startsWith("Bearer ")) {
    return res.status(401).json({ success: false, message: "Token tidak ditemukan" });
  }

  const token = auth.split(" ")[1];
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    if (decoded.role !== "superadmin") {
      return res.status(403).json({ success: false, message: "Akses ditolak" });
    }
    req.superadmin = decoded;
    next();
  } catch {
    return res.status(401).json({ success: false, message: "Token tidak valid atau sudah expired" });
  }
}
