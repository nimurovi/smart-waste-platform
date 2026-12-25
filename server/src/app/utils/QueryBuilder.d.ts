import type { Model, QueryFilter } from "mongoose";
import type { IMeta } from "../interfaces/response.interface.js";
import type { IBaseQuery } from "../validations/query.validation.js";
declare class QueryBuilder<T> {
    private readonly model;
    private readonly params;
    private readonly conditions;
    private sortOptions?;
    constructor(model: Model<T>, params: IBaseQuery, scope: QueryFilter<T>);
    search(fields: readonly string[]): this;
    filter(field: Extract<keyof T, string>, value: string | boolean | number | undefined): this;
    range(field: Extract<keyof T, string>, bounds: {
        min?: number;
        max?: number;
    } | {
        min?: Date;
        max?: Date;
    }): this;
    sort(): this;
    paginate(): Promise<{
        data: import("mongoose").IfAny<T, any, import("mongoose").Document<unknown, {}, T, {}, import("mongoose").DefaultSchemaOptions> & import("mongoose").Require_id<T> & {
            __v: number;
        } & import("mongoose").AddDefaultId<T, {}, import("mongoose").DefaultSchemaOptions>>[];
        meta: IMeta;
    }>;
    build(): import("mongoose").Query<import("mongoose").IfAny<T, any, import("mongoose").Document<unknown, {}, T, {}, import("mongoose").DefaultSchemaOptions> & import("mongoose").Require_id<T> & {
        __v: number;
    } & import("mongoose").AddDefaultId<T, {}, import("mongoose").DefaultSchemaOptions>>[], import("mongoose").IfAny<T, any, import("mongoose").Document<unknown, {}, T, {}, import("mongoose").DefaultSchemaOptions> & import("mongoose").Require_id<T> & {
        __v: number;
    } & import("mongoose").AddDefaultId<T, {}, import("mongoose").DefaultSchemaOptions>>, {}, import("mongoose").Require_id<T> extends infer T_1 ? T_1 extends import("mongoose").Require_id<T> ? T_1 extends {
        __v?: infer U;
    } ? T_1 : T_1 & {
        __v: number;
    } : never : never, "find", {}, import("mongoose").Require_id<T> extends infer T_1 ? T_1 extends import("mongoose").Require_id<T> ? T_1 extends {
        __v?: infer U;
    } ? T_1 : T_1 & {
        __v: number;
    } : never : never>;
}
export default QueryBuilder;
//# sourceMappingURL=QueryBuilder.d.ts.map