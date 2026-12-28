-- Solo per il computer locale e i controlli automatici. Online il segreto si crea a caso e non sta qui.
select vault.create_secret('segreto-finto-solo-per-le-prove-in-locale', 'app_secret')
where not exists (select 1 from vault.secrets where name = 'app_secret');
