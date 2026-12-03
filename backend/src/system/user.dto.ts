import { IsString, IsOptional, IsArray, IsUUID, IsEmail, MinLength } from 'class-validator';
import { Transform } from 'class-transformer';

/** 空字符串统一转为 undefined，避免可选字段被空串触发格式校验 */
const EmptyToUndefined = () =>
  Transform(({ value }) => (typeof value === 'string' && value.trim() === '' ? undefined : value));

export class CreateUserDto {
  @IsString()
  username: string;

  @IsString()
  @MinLength(6)
  password: string;

  @IsString()
  displayName: string;

  @IsOptional()
  @EmptyToUndefined()
  @IsString()
  phone?: string;

  @IsOptional()
  @EmptyToUndefined()
  @IsEmail({}, { message: '邮箱格式不正确' })
  email?: string;

  @IsOptional()
  @EmptyToUndefined()
  @IsUUID('4', { message: '部门参数不合法' })
  departmentId?: string;

  @IsOptional()
  @IsArray()
  @IsUUID('4', { each: true })
  roleIds?: string[];

  @IsOptional()
  @IsString()
  status?: string;
}

export class UpdateUserDto {
  @IsOptional()
  @IsString()
  displayName?: string;

  @IsOptional()
  @EmptyToUndefined()
  @IsString()
  phone?: string;

  @IsOptional()
  @EmptyToUndefined()
  @IsEmail({}, { message: '邮箱格式不正确' })
  email?: string;

  @IsOptional()
  @EmptyToUndefined()
  @IsUUID('4', { message: '部门参数不合法' })
  departmentId?: string;

  @IsOptional()
  @IsArray()
  @IsUUID('4', { each: true })
  roleIds?: string[];

  @IsOptional()
  @IsString()
  status?: string;
}

export class ResetPasswordDto {
  @IsString()
  @MinLength(6)
  newPassword: string;
}

export class AssignRolesDto {
  @IsArray()
  @IsUUID('4', { each: true })
  roleIds: string[];
}
