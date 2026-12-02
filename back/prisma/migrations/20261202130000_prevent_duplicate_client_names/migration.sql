BEGIN;

CREATE FUNCTION public.nexus_client_name_key(value text) RETURNS text
LANGUAGE sql IMMUTABLE STRICT PARALLEL SAFE
SET search_path = pg_catalog
AS $$
    SELECT btrim(regexp_replace(
        lower(regexp_replace(
            regexp_replace(normalize(value, NFD), U&'[nN]\0303', 'ñ', 'g'),
            U&'[\0300-\036F]', '', 'g'
        )),
        U&'[\0009-\000D\0020\00A0\1680\2000-\200A\2028\2029\202F\205F\3000\FEFF]+', ' ', 'g'
    ))
$$;

ALTER TABLE public."Client"
    ADD COLUMN "nameKey" text GENERATED ALWAYS AS (public.nexus_client_name_key(name)) STORED NOT NULL,
    ADD COLUMN "legacyNameConflict" boolean NOT NULL DEFAULT false;

-- Conservar las referencias de todos los registros que ya compartían un nombre.
UPDATE public."Client" AS client
SET "legacyNameConflict" = true
FROM (
    SELECT "nameKey"
    FROM public."Client"
    GROUP BY "nameKey"
    HAVING count(*) > 1
) AS conflicts
WHERE client."nameKey" = conflicts."nameKey";

CREATE INDEX "Client_nameKey_idx" ON public."Client" ("nameKey");
CREATE UNIQUE INDEX "Client_nameKey_unique"
    ON public."Client" ("nameKey") WHERE NOT "legacyNameConflict";

CREATE FUNCTION public.nexus_guard_client_name() RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $$
DECLARE
    candidate text := public.nexus_client_name_key(NEW.name);
BEGIN
    IF TG_OP = 'UPDATE' THEN
        IF candidate = OLD."nameKey" AND (OLD."isActive" OR NOT NEW."isActive") THEN
            NEW."legacyNameConflict" := OLD."legacyNameConflict";
            RETURN NEW;
        END IF;
    END IF;

    NEW."legacyNameConflict" := false;

    -- Sólo la migración marca excepciones. El índice único arbitra las escrituras nuevas.
    IF EXISTS (
        SELECT 1 FROM public."Client" AS client
        WHERE client."nameKey" = candidate
          AND client."legacyNameConflict"
          AND client.id <> NEW.id
    ) THEN
        RAISE unique_violation USING
            CONSTRAINT = 'Client_nameKey_unique',
            MESSAGE = 'Client name conflicts with a legacy record';
    END IF;

    RETURN NEW;
END;
$$;

CREATE TRIGGER "Client_guard_name"
    BEFORE INSERT OR UPDATE OF name, "isActive", "legacyNameConflict" ON public."Client"
    FOR EACH ROW EXECUTE FUNCTION public.nexus_guard_client_name();

COMMIT;
