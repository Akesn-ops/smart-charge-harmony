import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

/** The signed-in user's own roles (RLS: users can read only their own rows). */
export function useMyRoles() {
  const [uid, setUid] = useState<string | null | undefined>(undefined);
  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => setUid(data.session?.user.id ?? null));
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => setUid(session?.user.id ?? null));
    return () => sub.subscription.unsubscribe();
  }, []);
  return useQuery({
    // Keyed by account so one user's roles are never shown to the next; nothing runs until the account is known.
    queryKey: ["my-roles", uid],
    enabled: uid !== undefined,
    queryFn: async () => {
      if (!uid) return [] as string[];
      const { data, error } = await supabase.from("user_roles").select("role").eq("user_id", uid);
      if (error) throw error;
      return (data ?? []).map((r) => r.role as string);
    },
    staleTime: 0,
  });
}
