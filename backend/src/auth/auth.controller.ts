import { Body, Controller, Get, Post, Put, Req, UseGuards } from '@nestjs/common';
import { AuthService } from './auth.service';
import { LoginDto, ChangePasswordDto } from './auth.dto';
import { JwtAuthGuard } from './jwt-auth.guard';

interface AuthenticatedRequest extends Request {
  user: { sub: string; username: string; roles: string[]; permissions: string[] };
}

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('login')
  login(@Body() dto: LoginDto) { return this.authService.login(dto.username, dto.password); }

  @UseGuards(JwtAuthGuard)
  @Get('me')
  me(@Req() req: AuthenticatedRequest) { return this.authService.me(req.user.sub); }

  @UseGuards(JwtAuthGuard)
  @Get('preferences/theme')
  getTheme(@Req() req: AuthenticatedRequest) { return this.authService.getThemePreference(req.user.sub); }

  @UseGuards(JwtAuthGuard)
  @Put('preferences/theme')
  setTheme(@Body() dto: { theme: string }, @Req() req: AuthenticatedRequest) {
    return this.authService.setThemePreference(req.user.sub, dto.theme);
  }

  @UseGuards(JwtAuthGuard)
  @Post('change-password')
  changePassword(@Body() dto: ChangePasswordDto, @Req() req: AuthenticatedRequest) {
    return this.authService.changePassword(req.user.sub, dto.oldPassword, dto.newPassword);
  }
}
