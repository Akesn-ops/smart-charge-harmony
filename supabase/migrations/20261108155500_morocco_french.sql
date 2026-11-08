UPDATE public.countries SET default_language = 'fr', languages = CASE WHEN 'fr' = ANY(languages) THEN languages ELSE array_append(languages,'fr') END WHERE code = 'MA';
