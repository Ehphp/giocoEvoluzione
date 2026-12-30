-- Webbed feet: an adaptation of the forest that lets a creature swim, and that evolves its feet.
-- Same function as in 202612290001 with one more row. Its grants stay as they are.
create or replace function public.survival_adaptation_target(p_adaptation text)
returns text
language sql
immutable
set search_path = public
as $$
  select case p_adaptation
    when 'LONG_LEGS' then 'LIMBS_AND_FEET'
    when 'WEBBED_FEET' then 'LIMBS_AND_FEET'
    when 'LONG_TAIL' then 'TAIL'
    when 'HORNS' then 'HEAD_AND_CROWN'
    when 'STRONG_JAWS' then 'HEAD_AND_CROWN'
    when 'KEEN_EARS' then 'HEAD_AND_CROWN'
    when 'WIDE_EYES' then 'HEAD_AND_CROWN'
    when 'BIG_LUNGS' then 'BODY_SHAPE'
    when 'LARGE' then 'BODY_SHAPE'
    when 'SMALL' then 'BODY_SHAPE'
    when 'FAT' then 'BODY_SHAPE'
    when 'MIXED_STOMACH' then 'BODY_SHAPE'
    when 'ARMOR' then 'DORSAL_STRUCTURES'
    when 'CAMOUFLAGE' then 'SKIN_AND_COVERING'
  end
$$;
