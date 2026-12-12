/** Awaits a Supabase query and throws if it failed, so a rejected write cannot pass as success. */
export const must = async (query: PromiseLike<{ data: any; error: { message: string } | null }>): Promise<any> => {
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return data;
};
