/* A redirect and not a second copy: browsers keep saved factories apart for each address. */
export default { fetch(request) {
  const { pathname, search } = new URL(request.url);
  return Response.redirect('https://factoriomodeler.com' + pathname + search, 301);
} };
