export function GET(request: Request) {
  return Response.redirect(new URL('/blogs/guides/', request.url), 308);
}
