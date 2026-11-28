var SUPABASE_URL = "https://wasnusgckwabdywhseyc.supabase.co";
var SUPABASE_KEY = "sb_publishable_irVYf9PKzEtePl-qK37ZYw_jdEgt4VX";
  /* Sends your login along with AI requests */
  var _fetch = window.fetch;
  window.fetch = async function (url, opts) {
    if (typeof url === "string" && url.indexOf("/api/listing") === 0 && sb) {
      var s = await sb.auth.getSession();
      var t = s.data && s.data.session ? s.data.session.access_token : "";
      opts = opts || {};
      opts.headers = Object.assign({}, opts.headers, { authorization: "Bearer " + t });
    }
    return _fetch(url, opts);
  };
