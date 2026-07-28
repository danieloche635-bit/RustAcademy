import { CreateUserDto } from './create-user.dto';

export class UpdateUserDto extends PartialType(CreateUserDto) {}

function PartialType<T>(dto: new () => T): new () => Partial<T> {
  return dto as any;
}