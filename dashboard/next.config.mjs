/** @type {import('next').NextConfig} */
const nextConfig = {
  output: process.env.NEXT_OUTPUT === "standalone" ? "standalone" : undefined,
  poweredByHeader: false,
  allowedDevOrigins: ["192.168.200.4"],
};
export default nextConfig;
