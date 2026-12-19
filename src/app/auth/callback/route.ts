import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

function sanitizeRedirectPath(nextParam: string | null): string {
  if (!nextParam || !nextParam.startsWith("/") || nextParam.startsWith("//")) {
    return "/dashboard";
  }
  return nextParam;
}

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const oauthError = searchParams.get("error");
  const oauthErrorDesc = searchParams.get("error_description");
  const next = sanitizeRedirectPath(searchParams.get("next"));

  const buildLoginErrorUrl = (errorCode: string, message: string) => {
    const url = new URL("/login", origin);
    url.searchParams.set("error", errorCode);
    url.searchParams.set("message", message);
    return url;
  };

  if (oauthError) {
    return NextResponse.redirect(
      buildLoginErrorUrl(
        oauthError,
        oauthErrorDesc || "Google sign-in was cancelled or denied."
      )
    );
  }

  if (!code) {
    return NextResponse.redirect(
      buildLoginErrorUrl(
        "missing_code",
        "No authorization code was returned from Google OAuth. Check your Supabase Redirect URLs."
      )
    );
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseAnonKey) {
    return NextResponse.redirect(
      buildLoginErrorUrl(
        "config_error",
        "Supabase environment variables are missing on the server."
      )
    );
  }

  const forwardedHost = request.headers.get("x-forwarded-host");
  const isLocalEnv = process.env.NODE_ENV === "development";
  const redirectBase =
    !isLocalEnv && forwardedHost ? `https://${forwardedHost}` : origin;
  const redirectUrl = new URL(next, redirectBase);

  const response = NextResponse.redirect(redirectUrl);

  const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value, options }) => {
          response.cookies.set(name, value, options);
        });
      },
    },
  });

  const { data, error: exchangeError } =
    await supabase.auth.exchangeCodeForSession(code);

  if (exchangeError || !data?.user) {
    return NextResponse.redirect(
      buildLoginErrorUrl(
        "session_exchange_failed",
        exchangeError?.message ||
          "Failed to exchange OAuth authorization code for a session."
      )
    );
  }

  // Upsert profile so new Google users get full_name, email & avatar_url,
  // and existing users are updated cleanly without duplicate rows.
  const user = data.user;
  const meta = user.user_metadata ?? {};
  const fullName =
    (typeof meta.full_name === "string" && meta.full_name.trim()) ||
    (typeof meta.name === "string" && meta.name.trim()) ||
    user.email?.split("@")[0] ||
    "Student";
  const avatarUrl =
    (typeof meta.avatar_url === "string" && meta.avatar_url) ||
    (typeof meta.picture === "string" && meta.picture) ||
    null;

  const { error: profileError } = await supabase.from("profiles").upsert(
    {
      id: user.id,
      email: user.email ?? "",
      full_name: fullName,
      avatar_url: avatarUrl,
    },
    { onConflict: "id" }
  );

  if (profileError) {
    console.error("Profile upsert warning during OAuth callback:", profileError);
    // Do not block login if the profile row already exists via trigger;
    // only fail if no profile exists at all.
    const { data: existingProfile } = await supabase
      .from("profiles")
      .select("id")
      .eq("id", user.id)
      .maybeSingle();

    if (!existingProfile) {
      return NextResponse.redirect(
        buildLoginErrorUrl(
          "profile_creation_failed",
          `Signed in, but failed to initialize your student profile: ${profileError.message}`
        )
      );
    }
  }

  return response;
}
