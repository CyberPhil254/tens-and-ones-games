-- The two-account security test from docs/accounts-spec.md. Run it in the SQL editor (or with psql).
-- It makes two pretend parents, tries everything one must not be able to do to the other, shows one row
-- per check, and rolls everything back. Every row must say ok = true. Last run: 23 November 2026, 21 of 21.

begin;
create temp table t_res (n serial, test text, ok boolean, detail text) on commit drop;
grant all on t_res to authenticated, anon; grant usage on sequence t_res_n_seq to authenticated, anon;

insert into auth.users (id, instance_id, aud, role, email) values
 ('00000000-0000-4000-8000-00000000000a','00000000-0000-0000-0000-000000000000','authenticated','authenticated','a@example.com'),
 ('00000000-0000-4000-8000-00000000000b','00000000-0000-0000-0000-000000000000','authenticated','authenticated','b@example.com');
insert into private.invite_codes (code, max_uses) values ('TESTAA', 1), ('TESTBB', 1);

do $$
declare a uuid := '00000000-0000-4000-8000-00000000000a'; b uuid := '00000000-0000-4000-8000-00000000000b'; k int; v int;
begin
  -- Not signed in
  perform set_config('role','anon',true); perform set_config('request.jwt.claims','{"role":"anon"}',true);
  begin perform count(*) from public.children; insert into t_res(test,ok,detail) values('anon cannot read children',false,'read worked');
  exception when others then insert into t_res(test,ok,detail) values('anon cannot read children',true,sqlerrm); end;
  begin perform public.join_family('TESTAA','1'); insert into t_res(test,ok,detail) values('anon cannot join',false,'worked');
  exception when others then insert into t_res(test,ok,detail) values('anon cannot join',true,sqlerrm); end;

  -- Parent A
  perform set_config('role','authenticated',true);
  perform set_config('request.jwt.claims', json_build_object('sub',a,'role','authenticated')::text, true);
  begin insert into public.children(family_id,id,nickname,picture,stage) values (a,'c1','Ami','lion',2); insert into t_res(test,ok,detail) values('no child without a family',false,'worked');
  exception when others then insert into t_res(test,ok,detail) values('no child without a family',true,sqlerrm); end;
  begin insert into public.families(id,consent_version) values (a,'1'); insert into t_res(test,ok,detail) values('no family without the invite call',false,'worked');
  exception when others then insert into t_res(test,ok,detail) values('no family without the invite call',true,sqlerrm); end;
  begin perform public.join_family('NOPE99','1'); insert into t_res(test,ok,detail) values('wrong code refused',false,'worked');
  exception when others then insert into t_res(test,ok,detail) values('wrong code refused',true,sqlerrm); end;
  perform public.join_family(' testaa ','1');
  select count(*) into k from public.families; insert into t_res(test,ok,detail) values('A joins with code',k=1,k::text);
  insert into public.children(family_id,id,nickname,picture,stage) values (a,'c1','Ami','lion',2);
  insert into public.progress(family_id,child_id,doc) values (a,'c1','{"bones":1}');
  update public.progress set doc='{"bones":2}' where child_id='c1' and version=1; get diagnostics k = row_count;
  select version into v from public.progress where child_id='c1';
  insert into t_res(test,ok,detail) values('version goes up on update',k=1 and v=2,format('rows %s version %s',k,v));
  update public.progress set doc='{"bones":3}' where child_id='c1' and version=1; get diagnostics k = row_count;
  insert into t_res(test,ok,detail) values('stale version changes nothing',k=0,k::text);
  begin insert into public.children(family_id,id,nickname,picture,stage) values (a,'c2','A name that is far too long to be a nickname','lion',2); insert into t_res(test,ok,detail) values('long nickname refused',false,'worked');
  exception when others then insert into t_res(test,ok,detail) values('long nickname refused',true,sqlerrm); end;

  -- Parent B
  perform set_config('request.jwt.claims', json_build_object('sub',b,'role','authenticated')::text, true);
  begin perform public.join_family('TESTAA','1'); insert into t_res(test,ok,detail) values('used-up code refused',false,'worked');
  exception when others then insert into t_res(test,ok,detail) values('used-up code refused',true,sqlerrm); end;
  perform public.join_family('TESTBB','1');
  select count(*) into k from public.children; insert into t_res(test,ok,detail) values('B sees none of A''s children',k=0,k::text);
  select count(*) into k from public.progress; insert into t_res(test,ok,detail) values('B sees none of A''s progress',k=0,k::text);
  select count(*) into k from public.families; insert into t_res(test,ok,detail) values('B sees only own family',k=1,k::text);
  update public.children set nickname='Hacked' where family_id=a; get diagnostics k = row_count; insert into t_res(test,ok,detail) values('B cannot change A''s child',k=0,k::text);
  update public.progress set doc='{}' where family_id=a; get diagnostics k = row_count; insert into t_res(test,ok,detail) values('B cannot change A''s progress',k=0,k::text);
  delete from public.children where family_id=a; get diagnostics k = row_count; insert into t_res(test,ok,detail) values('B cannot delete A''s child',k=0,k::text);
  begin insert into public.children(family_id,id,nickname,picture,stage) values (a,'x','Bad','owl',1); insert into t_res(test,ok,detail) values('B cannot add a child to A',false,'worked');
  exception when others then insert into t_res(test,ok,detail) values('B cannot add a child to A',true,sqlerrm); end;
  insert into public.children(family_id,id,nickname,picture,stage) values (b,'c1','Ben','owl',1);
  begin update public.children set family_id=a where family_id=b; insert into t_res(test,ok,detail) values('B cannot move a child into A',false,'worked');
  exception when others then insert into t_res(test,ok,detail) values('B cannot move a child into A',true,sqlerrm); end;
  begin perform count(*) from private.invite_codes; insert into t_res(test,ok,detail) values('codes unreadable',false,'read worked');
  exception when others then insert into t_res(test,ok,detail) values('codes unreadable',true,sqlerrm); end;

  -- Parent A deletes the account
  perform set_config('request.jwt.claims', json_build_object('sub',a,'role','authenticated')::text, true);
  perform public.delete_account();
  perform set_config('role','postgres',true);
  select (select count(*) from auth.users where id=a)+(select count(*) from public.families where id=a)+(select count(*) from public.children where family_id=a)+(select count(*) from public.progress where family_id=a) into k;
  insert into t_res(test,ok,detail) values('A deleted: nothing left',k=0,k::text);
  select count(*) into k from public.children where family_id=b; insert into t_res(test,ok,detail) values('B untouched by A''s delete',k=1,k::text);
end $$;
reset role;
create temp table t_out on commit drop as select * from t_res;
select n, test, ok, detail from t_out order by n;
rollback;
