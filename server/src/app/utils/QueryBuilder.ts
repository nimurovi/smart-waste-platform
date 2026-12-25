import type { Model, QueryFilter } from "mongoose";

import AppError from "../errors/AppError.js";
import type { IMeta } from "../interfaces/response.interface.js";
import type { IBaseQuery } from "../validations/query.validation.js";

class QueryBuilder<T> {
  private readonly conditions: QueryFilter<T>[];
  private sortOptions?: Record<string, 1 | -1>;

  constructor(
    private readonly model: Model<T>,
    private readonly params: IBaseQuery,
    scope: QueryFilter<T>
  ) {
    this.conditions = [scope];
  }

  // Search functionality
  search(fields: readonly string[]): this {
    const term = this.params.search?.trim();

    if (!term || fields.length === 0) {
      return this;
    }

    const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

    const pattern = new RegExp(escaped, "i");

    const alternatives = fields.map(
      (field) => ({ [field]: pattern }) as QueryFilter<T>
    );

    this.conditions.push({
      $or: alternatives,
    });

    return this;
  }

  // Exact match filtering
  filter(
    field: Extract<keyof T, string>,
    value: string | boolean | number | undefined
  ): this {
    if (value === undefined) {
      return this;
    }

    this.conditions.push({
      [field]: { $eq: value },
    } as QueryFilter<T>);

    return this;
  }

  // Numeric and date range filtering
  range(
    field: Extract<keyof T, string>,
    bounds:
      | { min?: number; max?: number }
      | { min?: Date; max?: Date }
  ): this {
    const { min, max } = bounds;

    if (min === undefined && max === undefined) {
      return this;
    }

    for (const bound of [min, max]) {
      if (
        bound !== undefined &&
        !Number.isFinite(bound.valueOf())
      ) {
        throw new AppError(
          400,
          "Invalid range for " + field
        );
      }
    }

    if (
      min !== undefined &&
      max !== undefined &&
      min > max
    ) {
      throw new AppError(
        400,
        "Minimum exceeds maximum for " + field
      );
    }

    this.conditions.push({
      [field]: {
        ...(min !== undefined && { $gte: min }),
        ...(max !== undefined && { $lte: max }),
      },
    } as QueryFilter<T>);

    return this;
  }

  // Sorting functionality
  sort(): this {
    const { sortBy, sortOrder } = this.params;

    const direction = sortOrder === "asc" ? 1 : -1;

    this.sortOptions = {
      [sortBy]: direction,
      _id: direction,
    };

    return this;
  }

  // Pagination and metadata
  async paginate() {
    const { page, limit } = this.params;

    const skip = (page - 1) * limit;

    // Apply default sorting if not already applied
    if (!this.sortOptions) {
      this.sort();
    }

    // Fetch records and total count
    const [data, total] = await Promise.all([
      this.build().skip(skip).limit(limit).exec(),

      this.model
        .countDocuments()
        .and(this.conditions)
        .exec(),
    ]);

    // Generate pagination metadata
    const meta: IMeta = {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    };

    return {
      data,
      meta,
    };
  }

  // Build final MongoDB query
  build() {
    const query = this.model.find().and(this.conditions);

    if (this.sortOptions) {
      query.sort(this.sortOptions);
    }

    return query;
  }
}

export default QueryBuilder;