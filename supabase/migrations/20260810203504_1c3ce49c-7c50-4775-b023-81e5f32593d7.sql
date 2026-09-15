REVOKE EXECUTE ON FUNCTION public.seed_demo_chargers() FROM authenticated;
REVOKE EXECUTE ON FUNCTION public.simulate_payment(uuid) FROM authenticated;

-- Solo service_role o superusuario pueden ejecutarlas ahora
GRANT EXECUTE ON FUNCTION public.seed_demo_chargers() TO service_role;
GRANT EXECUTE ON FUNCTION public.simulate_payment(uuid) TO service_role;