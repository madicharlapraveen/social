import { getFirebaseClientConfigStatus } from "@social/db";
import { SocialShell } from "@/components/social-shell";

export const dynamic = "force-dynamic";

export default function HomePage() {
  const firebase = getFirebaseClientConfigStatus(process.env);
  const metaConfigured = Boolean(process.env.META_APP_ID && process.env.META_APP_SECRET);

  return (
    <SocialShell
      firebaseConfigured={firebase.configured}
      missingFirebaseKeys={firebase.missingKeys}
      metaApiVersion={process.env.META_GRAPH_API_VERSION || "v27.0"}
      metaConfigured={metaConfigured}
      appUrl={process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"}
    />
  );
}
