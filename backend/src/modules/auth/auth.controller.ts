import { Controller, Post, Body, HttpCode, HttpStatus } from '@nestjs/common';
import { AuthService, TokenResponse } from './auth.service';
import { LoginDto } from './auth.dto';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(@Body() dto: LoginDto): Promise<TokenResponse> {
    return this.authService.validateLogin(dto.email, dto.password);
  }
}
